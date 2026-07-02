import StoreSettings from '../../admin/models/StoreSettings.js';
import type { AiToolExecutionContext, AiToolExecutionResult } from './tool.types.js';

export const getShippingPoliciesTool = {
  name: 'getShippingPolicies' as const,
  execute: async (
    _args: Record<string, unknown>,
    _context: AiToolExecutionContext
  ): Promise<AiToolExecutionResult> => {
    try {
      const settings = await StoreSettings.findOne({ key: 'default' });

      const policies = {
        defaultShippingFee: settings?.defaultShippingFee || 30000,
        freeShippingThreshold: settings?.freeShippingThreshold || 0,
        policyText: 'Thời gian giao hàng tiêu chuẩn từ 1-3 ngày tùy khu vực. ' +
          (settings?.freeShippingThreshold && settings.freeShippingThreshold > 0 
            ? `Miễn phí vận chuyển cho đơn hàng từ ${settings.freeShippingThreshold.toLocaleString('vi-VN')}đ.`
            : 'Hiện tại cửa hàng áp dụng tính phí vận chuyển theo cước của đơn vị vận chuyển (Giao Hàng Nhanh).')
      };

      return {
        toolName: 'getShippingPolicies',
        status: 'SUCCESS',
        result: policies,
        errorCode: null,
        errorMessage: null,
        handoffReason: null,
      };
    } catch (error: any) {
      console.error('[AI Tool] getShippingPolicies error:', error);
      return {
        toolName: 'getShippingPolicies',
        status: 'FAILED',
        result: null,
        errorCode: 'INTERNAL_ERROR',
        errorMessage: 'Không thể truy xuất thông tin chính sách giao hàng.',
        handoffReason: null,
      };
    }
  },
};
