import { api } from "../../lib/api";

export type ProvinceItem = {
  ProvinceID: number;
  ProvinceName: string;
  NameExtension?: string[];
};

export type DistrictItem = {
  DistrictID: number;
  DistrictName: string;
  ProvinceID: number;
  NameExtension?: string[];
};

export type WardItem = {
  WardCode: string;
  WardName: string;
  DistrictID: number;
  NameExtension?: string[];
};

let cachedProvinces: ProvinceItem[] | null = null;
const cachedDistricts = new Map<number, DistrictItem[]>();
const cachedWards = new Map<number, WardItem[]>();

export async function fetchProvincesVn(): Promise<ProvinceItem[]> {
  if (cachedProvinces) {
    return cachedProvinces;
  }
  const { data } = await api.get<{ success: boolean; data: ProvinceItem[] }>("/api/v1/shipping/provinces");
  if (data.success && data.data) {
    cachedProvinces = data.data;
    return cachedProvinces;
  }
  return [];
}

export async function fetchDistrictsByProvinceCode(provinceId: number): Promise<DistrictItem[]> {
  if (cachedDistricts.has(provinceId)) {
    return cachedDistricts.get(provinceId) || [];
  }
  const { data } = await api.get<{ success: boolean; data: DistrictItem[] }>(`/api/v1/shipping/districts`, {
    params: { province_id: provinceId },
  });
  if (data.success && data.data) {
    cachedDistricts.set(provinceId, data.data);
    return data.data;
  }
  return [];
}

export async function fetchWardsByDistrictCode(districtId: number): Promise<WardItem[]> {
  if (cachedWards.has(districtId)) {
    return cachedWards.get(districtId) || [];
  }
  const { data } = await api.get<{ success: boolean; data: WardItem[] }>(`/api/v1/shipping/wards`, {
    params: { district_id: districtId },
  });
  if (data.success && data.data) {
    cachedWards.set(districtId, data.data);
    return data.data;
  }
  return [];
}
