import mongoose from 'mongoose';
import { ShippingService } from '../../logistics/services/shipping.service.js';
import Cart from '../../order/models/Cart.js';
import type { AiToolExecutionContext, AiToolExecutionResult } from './tool.types.js';

function normalizeString(str: string): string {
  if (!str) return '';
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, '')
    .trim();
}

function findBestMatch(keyword: string, items: any[], nameKey: string): any {
  if (!keyword || !items || items.length === 0) return null;
  const normalizedKeyword = normalizeString(keyword);
  
  // Exact match after normalization
  let match = items.find(item => normalizeString(item[nameKey]) === normalizedKeyword);
  if (match) return match;

  // Includes match
  match = items.find(item => {
    const itemName = normalizeString(item[nameKey]);
    return itemName.includes(normalizedKeyword) || normalizedKeyword.includes(itemName);
  });
  
  return match || null;
}

export interface EstimateShippingFeeArgs {
  provinceName: string;
  districtName: string;
  wardName?: string;
}

export const estimateShippingFeeTool = {
  name: 'estimateShippingFee' as const,
  execute: async (
    args: Record<string, unknown>,
    context: AiToolExecutionContext
  ): Promise<AiToolExecutionResult> => {
    const { provinceName, districtName, wardName } = args as unknown as EstimateShippingFeeArgs;
    
    if (!provinceName || !districtName) {
      return {
        toolName: 'estimateShippingFee',
        status: 'INVALID_REQUEST',
        result: null,
        errorCode: 'MISSING_ADDRESS',
        errorMessage: 'Vui lòng cung cấp đầy đủ tên Tỉnh/Thành phố và Quận/Huyện.',
        handoffReason: null,
      };
    }

    try {
      // 1. Map text to GHN IDs
      const provinces = await ShippingService.getProvinces();
      const province = findBestMatch(provinceName, provinces, 'ProvinceName');
      if (!province) {
        return {
          toolName: 'estimateShippingFee',
          status: 'INVALID_REQUEST',
          result: null,
          errorCode: 'INVALID_PROVINCE',
          errorMessage: `Không tìm thấy tỉnh/thành phố nào phù hợp với "${provinceName}". Vui lòng kiểm tra lại.`,
          handoffReason: null,
        };
      }

      const districts = await ShippingService.getDistricts(province.ProvinceID);
      const district = findBestMatch(districtName, districts, 'DistrictName');
      if (!district) {
        return {
          toolName: 'estimateShippingFee',
          status: 'INVALID_REQUEST',
          result: null,
          errorCode: 'INVALID_DISTRICT',
          errorMessage: `Không tìm thấy quận/huyện "${districtName}" thuộc ${province.ProvinceName}. Vui lòng kiểm tra lại.`,
          handoffReason: null,
        };
      }

      let wardCode = '';
      if (wardName) {
        const wards = await ShippingService.getWards(district.DistrictID);
        const ward = findBestMatch(wardName, wards, 'WardName');
        if (ward) wardCode = String(ward.WardCode);
      }

      // 2. Fetch Cart and map to cart_items
      const isObjectId = mongoose.Types.ObjectId.isValid(context.actorId);
      const cartQuery = isObjectId 
        ? { customer: context.actorId, status: 'ACTIVE' }
        : { sessionId: context.actorId, status: 'ACTIVE' };

      const cart = await Cart.findOne(cartQuery).populate('items.productVariant');
      
      let cart_items: Array<{ productId: string, weight: number, length: number, width: number, height: number, quantity: number }> = [];
      let subtotal = 0;
      let usedDefaultSize = false;

      if (cart && cart.items && cart.items.length > 0) {
        cart.items.forEach((item: any) => {
          if (item.productVariant) {
            const price = parseFloat(item.productVariant.price.toString());
            subtotal += price * item.quantity;
            // Assuming default dimensions for flowers if not in DB
            cart_items.push({
              productId: String(item.productVariant._id || 'default'),
              weight: 500,
              length: 30,
              width: 20,
              height: 20,
              quantity: item.quantity
            });
          }
        });
      }

      if (cart_items.length === 0) {
        usedDefaultSize = true;
        subtotal = 500000;
        cart_items.push({
          productId: 'default',
          weight: 500,
          length: 30,
          width: 20,
          height: 20,
          quantity: 1
        });
      }

      // 3. Calculate Fee
      const fee = await ShippingService.calculateFee({
        to_district_id: district.DistrictID,
        to_ward_code: wardCode,
        cart_items,
        subtotal
      });

      return {
        toolName: 'estimateShippingFee',
        status: 'SUCCESS',
        result: {
          fee,
          province: province.ProvinceName,
          district: district.DistrictName,
          ward: wardCode ? 'Có' : 'Không (tính phí cấp huyện)',
          usedDefaultSize,
          message: usedDefaultSize 
            ? 'Khách hàng chưa có sản phẩm trong giỏ. Đây là phí ship ước tính cho 1 bó hoa tiêu chuẩn. BẮT BUỘC báo giá tiền này cho khách tham khảo ngay, KHÔNG ĐƯỢC hỏi thêm khách mua gì.' 
            : 'Đã tính phí dựa trên các sản phẩm hiện có trong giỏ hàng.'
        },
        errorCode: null,
        errorMessage: null,
        handoffReason: null,
      };
    } catch (error: any) {
      console.error('[AI Tool] estimateShippingFee error:', error);
      return {
        toolName: 'estimateShippingFee',
        status: 'FAILED',
        result: null,
        errorCode: 'SHIPPING_FEE_ERROR',
        errorMessage: error.message || 'Lỗi khi tính phí vận chuyển.',
        handoffReason: null,
      };
    }
  },
};
