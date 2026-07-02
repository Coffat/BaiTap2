import { useEffect, useState } from "react";
import {
  fetchProvincesVn,
  fetchDistrictsByProvinceCode,
  fetchWardsByDistrictCode,
  ProvinceItem,
  DistrictItem,
  WardItem,
} from "./provincesApi";

type ResolvedAddressParts = {
  province?: string;
  district?: string;
  ward?: string;
  provinceCode?: number | null;
  districtCode?: number | null;
  wardCode?: string | null;
};

type VietnamAddressPickerProps = {
  onResolvedChange: (parts: ResolvedAddressParts) => void;
  className?: string;
  initialProvinceName?: string;
  initialDistrictName?: string;
  initialWardName?: string;
};

export function VietnamAddressPicker({ onResolvedChange, className, initialProvinceName, initialDistrictName, initialWardName }: VietnamAddressPickerProps) {
  const [provinces, setProvinces] = useState<ProvinceItem[]>([]);
  const [districts, setDistricts] = useState<DistrictItem[]>([]);
  const [wards, setWards] = useState<WardItem[]>([]);

  const [provinceCode, setProvinceCode] = useState<number | null>(null);
  const [districtCode, setDistrictCode] = useState<number | null>(null);
  const [wardCode, setWardCode] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // When initial props change, reset local state if they don't match
  useEffect(() => {
    if (initialProvinceName && provinces.length > 0) {
      const search = initialProvinceName.toLowerCase().trim();
      const match = provinces.find((p) => {
        if (p.ProvinceName.toLowerCase().trim() === search) return true;
        if (p.NameExtension && p.NameExtension.some(ext => ext.toLowerCase().trim() === search)) return true;
        return false;
      });
      if (match) setProvinceCode(match.ProvinceID);
    }
  }, [initialProvinceName, provinces]);

  useEffect(() => {
    if (initialDistrictName && districts.length > 0) {
      const search = initialDistrictName.toLowerCase().trim();
      const match = districts.find((d) => {
        if (d.DistrictName.toLowerCase().trim() === search) return true;
        if (d.NameExtension && d.NameExtension.some(ext => ext.toLowerCase().trim() === search)) return true;
        return false;
      });
      if (match) setDistrictCode(match.DistrictID);
    }
  }, [initialDistrictName, districts]);

  useEffect(() => {
    if (initialWardName && wards.length > 0) {
      const search = initialWardName.toLowerCase().trim();
      const match = wards.find((w) => {
        if (w.WardName.toLowerCase().trim() === search) return true;
        if (w.NameExtension && w.NameExtension.some(ext => ext.toLowerCase().trim() === search)) return true;
        return false;
      });
      if (match) setWardCode(match.WardCode);
    }
  }, [initialWardName, wards]);

  useEffect(() => {
    let mounted = true;
    const bootstrap = async () => {
      setLoading(true);
      setLoadError(null);
      try {
        const data = await fetchProvincesVn();
        if (!mounted) return;
        setProvinces(data);
      } catch {
        if (!mounted) return;
        setLoadError("Không tải được dữ liệu tỉnh thành. Vui lòng thử lại sau.");
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void bootstrap();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let mounted = true;
    if (!provinceCode) {
      setDistricts([]);
      setDistrictCode(null);
      return () => {
        mounted = false;
      };
    }

    const loadDistricts = async () => {
      try {
        const data = await fetchDistrictsByProvinceCode(provinceCode);
        if (!mounted) return;
        setDistricts(data);
        if (!initialDistrictName) setDistrictCode(null);
      } catch {
        if (!mounted) return;
        setLoadError("Không tải được quận/huyện. Vui lòng chọn lại tỉnh/thành.");
      }
    };
    void loadDistricts();
    return () => {
      mounted = false;
    };
  }, [provinceCode, initialDistrictName]);

  useEffect(() => {
    let mounted = true;
    if (!districtCode) {
      setWards([]);
      setWardCode(null);
      return () => {
        mounted = false;
      };
    }

    const loadWards = async () => {
      try {
        const data = await fetchWardsByDistrictCode(districtCode);
        if (!mounted) return;
        setWards(data);
        if (!initialWardName) setWardCode(null);
      } catch {
        if (!mounted) return;
        setLoadError("Không tải được phường/xã. Vui lòng chọn lại quận/huyện.");
      }
    };
    void loadWards();
    return () => {
      mounted = false;
    };
  }, [districtCode, initialWardName]);

  useEffect(() => {
    const provinceName = provinces.find((item) => item.ProvinceID === provinceCode)?.ProvinceName;
    const districtName = districts.find((item) => item.DistrictID === districtCode)?.DistrictName;
    const wardName = wards.find((item) => item.WardCode === wardCode)?.WardName;

    onResolvedChange({
      province: provinceName,
      district: districtName,
      ward: wardName,
      provinceCode,
      districtCode,
      wardCode: wardCode ? String(wardCode) : null,
    });
  }, [provinceCode, districtCode, wardCode, provinces, districts, wards, onResolvedChange]);

  return (
    <div className={className}>
      <p className="mb-2 text-xs font-semibold text-midnight-purple">Chọn địa chỉ giao hàng (Theo chuẩn GHN)</p>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="block">
          <span className="mb-1 block text-xs font-medium text-dusk-gray">Tỉnh/Thành phố</span>
          <select
            value={provinceCode ?? ""}
            onChange={(e) => setProvinceCode(e.target.value ? Number(e.target.value) : null)}
            className="h-11 w-full rounded-xl border border-crystal-border bg-pure-ivory/90 px-3 text-sm text-deep-plum outline-none focus:ring-2 focus:ring-primary/40"
          >
            <option value="">{loading ? "Đang tải..." : "Chọn Tỉnh/Thành phố"}</option>
            {provinces.map((province) => (
              <option key={province.ProvinceID} value={province.ProvinceID}>
                {province.ProvinceName}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-dusk-gray">Quận/Huyện</span>
          <select
            value={districtCode ?? ""}
            disabled={!provinceCode}
            onChange={(e) => setDistrictCode(e.target.value ? Number(e.target.value) : null)}
            className="h-11 w-full rounded-xl border border-crystal-border bg-pure-ivory/90 px-3 text-sm text-deep-plum outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60"
          >
            <option value="">Chọn Quận/Huyện</option>
            {districts.map((district) => (
              <option key={district.DistrictID} value={district.DistrictID}>
                {district.DistrictName}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="mb-1 block text-xs font-medium text-dusk-gray">Phường/Xã</span>
          <select
            value={wardCode ?? ""}
            disabled={!districtCode}
            onChange={(e) => setWardCode(e.target.value || null)}
            className="h-11 w-full rounded-xl border border-crystal-border bg-pure-ivory/90 px-3 text-sm text-deep-plum outline-none focus:ring-2 focus:ring-primary/40 disabled:opacity-60"
          >
            <option value="">Chọn Phường/Xã</option>
            {wards.map((ward) => (
              <option key={ward.WardCode} value={ward.WardCode}>
                {ward.WardName}
              </option>
            ))}
          </select>
        </label>
      </div>
      {loadError ? <p className="mt-2 text-xs text-error">{loadError}</p> : null}
    </div>
  );
}
