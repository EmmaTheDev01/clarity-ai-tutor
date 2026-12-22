import { useCallback, useEffect, useState } from "react";

export interface CurrencyOption {
  code: string;
  label: string;
  country?: string;
}

export const POPULAR_CURRENCIES: CurrencyOption[] = [
  { code: "USD", label: "USD ($)", country: "United States" },
  { code: "RWF", label: "RWF (FRw)", country: "Rwanda" },
  { code: "KES", label: "KES (KSh)", country: "Kenya" },
  { code: "UGX", label: "UGX (USh)", country: "Uganda" },
  { code: "TZS", label: "TZS (TSh)", country: "Tanzania" },
  { code: "NGN", label: "NGN (₦)", country: "Nigeria" },
  { code: "GHS", label: "GHS (₵)", country: "Ghana" },
  { code: "ZAR", label: "ZAR (R)", country: "South Africa" },
  { code: "EUR", label: "EUR (€)", country: "Europe" },
  { code: "GBP", label: "GBP (£)", country: "United Kingdom" },
  { code: "CAD", label: "CAD ($)", country: "Canada" },
  { code: "AUD", label: "AUD ($)", country: "Australia" },
  { code: "INR", label: "INR (₹)", country: "India" },
];

const ZERO_DECIMAL_CURRENCIES = new Set([
  "RWF",
  "UGX",
  "TZS",
  "BIF",
  "XOF",
  "XAF",
  "JPY",
  "KRW",
  "VND",
  "IDR",
  "CLP",
  "PYG",
  "GNF",
  "KMF",
  "DJF",
]);

const TIMEZONE_TO_CURRENCY: Record<string, { code: string; country: string }> = {
  "Africa/Kigali": { code: "RWF", country: "Rwanda" },
  "Africa/Nairobi": { code: "KES", country: "Kenya" },
  "Africa/Kampala": { code: "UGX", country: "Uganda" },
  "Africa/Dar_es_Salaam": { code: "TZS", country: "Tanzania" },
  "Africa/Lagos": { code: "NGN", country: "Nigeria" },
  "Africa/Accra": { code: "GHS", country: "Ghana" },
  "Africa/Johannesburg": { code: "ZAR", country: "South Africa" },
  "Africa/Cairo": { code: "EGP", country: "Egypt" },
  "Africa/Addis_Ababa": { code: "ETB", country: "Ethiopia" },
  "Africa/Casablanca": { code: "MAD", country: "Morocco" },
  "Europe/London": { code: "GBP", country: "United Kingdom" },
  "Europe/Paris": { code: "EUR", country: "France" },
  "Europe/Berlin": { code: "EUR", country: "Germany" },
  "Europe/Madrid": { code: "EUR", country: "Spain" },
  "Europe/Rome": { code: "EUR", country: "Italy" },
  "Europe/Amsterdam": { code: "EUR", country: "Netherlands" },
  "Europe/Brussels": { code: "EUR", country: "Belgium" },
  "Europe/Dublin": { code: "EUR", country: "Ireland" },
  "Europe/Zurich": { code: "CHF", country: "Switzerland" },
  "Asia/Kolkata": { code: "INR", country: "India" },
  "Asia/Tokyo": { code: "JPY", country: "Japan" },
  "Asia/Seoul": { code: "KRW", country: "South Korea" },
  "Asia/Singapore": { code: "SGD", country: "Singapore" },
  "Asia/Dubai": { code: "AED", country: "UAE" },
  "America/Toronto": { code: "CAD", country: "Canada" },
  "America/Vancouver": { code: "CAD", country: "Canada" },
  "America/Sao_Paulo": { code: "BRL", country: "Brazil" },
  "America/Mexico_City": { code: "MXN", country: "Mexico" },
  "Australia/Sydney": { code: "AUD", country: "Australia" },
  "Australia/Melbourne": { code: "AUD", country: "Australia" },
};

const COUNTRY_TO_CURRENCY: Record<string, string> = {
  RW: "RWF",
  KE: "KES",
  UG: "UGX",
  TZ: "TZS",
  NG: "NGN",
  GH: "GHS",
  ZA: "ZAR",
  EG: "EGP",
  ET: "ETB",
  MA: "MAD",
  GB: "GBP",
  UK: "GBP",
  US: "USD",
  CA: "CAD",
  AU: "AUD",
  IN: "INR",
  JP: "JPY",
  KR: "KRW",
  SG: "SGD",
  AE: "AED",
  CH: "CHF",
  BR: "BRL",
  MX: "MXN",
  FR: "EUR",
  DE: "EUR",
  ES: "EUR",
  IT: "EUR",
  NL: "EUR",
  BE: "EUR",
  IE: "EUR",
  PT: "EUR",
  AT: "EUR",
  FI: "EUR",
  GR: "EUR",
};

const CACHE_KEY = "purelearn_fx_cache_v1";
const MANUAL_CURRENCY_KEY = "purelearn_preferred_currency";
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour live exchange rate cache

interface CachedFxPayload {
  rates: Record<string, number>;
  detectedCurrency: string;
  detectedCountry: string;
  updatedAt: number;
}

export function inferCurrencyFromTimezone(): { code: string; country: string } {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz && TIMEZONE_TO_CURRENCY[tz]) {
      return TIMEZONE_TO_CURRENCY[tz];
    }
    if (tz?.startsWith("Europe/")) {
      return { code: "EUR", country: "Europe" };
    }
  } catch {
    // fallback below
  }
  return { code: "USD", country: "United States" };
}

export function convertUsdAmount(usdAmount: number, rate: number, currencyCode: string): number {
  if (!Number.isFinite(usdAmount) || usdAmount <= 0) return 0;
  const raw = usdAmount * (Number.isFinite(rate) && rate > 0 ? rate : 1);
  if (ZERO_DECIMAL_CURRENCIES.has(currencyCode.toUpperCase()) || raw >= 100) {
    return Math.round(raw);
  }
  return Math.round(raw * 100) / 100;
}

export function formatLocalPrice(
  usdAmount: number,
  currencyCode: string,
  rate: number,
): string {
  const code = (currencyCode || "USD").toUpperCase();
  const converted = convertUsdAmount(usdAmount, rate, code);
  const isZeroDec = ZERO_DECIMAL_CURRENCIES.has(code) || Number.isInteger(converted);

  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: code,
      minimumFractionDigits: isZeroDec ? 0 : 2,
      maximumFractionDigits: isZeroDec ? 0 : 2,
    }).format(converted);
  } catch {
    return `${code} ${converted.toLocaleString()}`;
  }
}

async function fetchLiveUsdRates(): Promise<Record<string, number>> {
  // Primary: open.er-api.com (160+ world currencies including RWF, KES, UGX, NGN, ZAR, EUR, GBP, etc.)
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD");
    if (res.ok) {
      const json = await res.json();
      if (json?.rates && typeof json.rates === "object") {
        return json.rates as Record<string, number>;
      }
    }
  } catch {
    // fall through to secondary
  }

  // Fallback: Frankfurter (ECB rates)
  try {
    const res = await fetch("https://api.frankfurter.app/latest?from=USD");
    if (res.ok) {
      const json = await res.json();
      if (json?.rates && typeof json.rates === "object") {
        return { USD: 1, ...(json.rates as Record<string, number>) };
      }
    }
  } catch {
    // ignore
  }

  return { USD: 1 };
}

async function detectUserLocationCurrency(): Promise<{ code: string; country: string }> {
  // Primary: ipapi.co (returns currency + country_name directly)
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const res = await fetch("https://ipapi.co/json/", { signal: controller.signal });
    clearTimeout(timeout);
    if (res.ok) {
      const json = await res.json();
      const currency = typeof json?.currency === "string" ? json.currency.toUpperCase() : "";
      const countryCode = typeof json?.country_code === "string" ? json.country_code.toUpperCase() : "";
      const countryName = typeof json?.country_name === "string" ? json.country_name : "";
      if (currency && /^[A-Z]{3}$/.test(currency)) {
        return { code: currency, country: countryName || countryCode || "Your region" };
      }
      if (countryCode && COUNTRY_TO_CURRENCY[countryCode]) {
        return { code: COUNTRY_TO_CURRENCY[countryCode], country: countryName || countryCode };
      }
    }
  } catch {
    // fall through
  }

  // Secondary: geojs.io
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch("https://get.geojs.io/v1/ip/country.json", { signal: controller.signal });
    clearTimeout(timeout);
    if (res.ok) {
      const json = await res.json();
      const countryCode = typeof json?.country === "string" ? json.country.toUpperCase() : "";
      const countryName = typeof json?.name === "string" ? json.name : "";
      if (countryCode && COUNTRY_TO_CURRENCY[countryCode]) {
        return { code: COUNTRY_TO_CURRENCY[countryCode], country: countryName || countryCode };
      }
    }
  } catch {
    // fall through
  }

  return inferCurrencyFromTimezone();
}

export function useLocalCurrency() {
  const [currency, setCurrencyState] = useState<string>("USD");
  const [detectedCountry, setDetectedCountry] = useState<string>("");
  const [rates, setRates] = useState<Record<string, number>>({ USD: 1 });
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [rateUpdatedAt, setRateUpdatedAt] = useState<number | null>(null);

  useEffect(() => {
    let active = true;

    const init = async () => {
      const manualPref =
        typeof window !== "undefined" ? window.localStorage.getItem(MANUAL_CURRENCY_KEY) : null;

      // 1. Check fresh cache (1h TTL)
      try {
        const rawCache = typeof window !== "undefined" ? window.localStorage.getItem(CACHE_KEY) : null;
        if (rawCache) {
          const parsed = JSON.parse(rawCache) as CachedFxPayload;
          if (parsed?.rates && Date.now() - parsed.updatedAt < CACHE_TTL_MS) {
            if (!active) return;
            setRates(parsed.rates);
            setDetectedCountry(parsed.detectedCountry || "");
            setRateUpdatedAt(parsed.updatedAt);
            const target = manualPref && parsed.rates[manualPref] ? manualPref : parsed.detectedCurrency;
            setCurrencyState(parsed.rates[target] ? target : "USD");
            setIsLoading(false);
            return;
          }
        }
      } catch {
        // ignore bad cache
      }

      // 2. Fetch live exchange rates & detect user location in parallel
      const [liveRates, location] = await Promise.all([
        fetchLiveUsdRates(),
        detectUserLocationCurrency(),
      ]);

      if (!active) return;

      const now = Date.now();
      const resolvedDetected = liveRates[location.code] ? location.code : "USD";
      const finalCurrency =
        manualPref && liveRates[manualPref] ? manualPref : resolvedDetected;

      setRates(liveRates);
      setDetectedCountry(location.country);
      setCurrencyState(finalCurrency);
      setRateUpdatedAt(now);
      setIsLoading(false);

      try {
        const payload: CachedFxPayload = {
          rates: liveRates,
          detectedCurrency: resolvedDetected,
          detectedCountry: location.country,
          updatedAt: now,
        };
        window.localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
      } catch {
        // ignore storage quota errors
      }
    };

    void init();
    return () => {
      active = false;
    };
  }, []);

  const setCurrency = useCallback((nextCode: string) => {
    const code = nextCode.toUpperCase();
    setCurrencyState(code);
    try {
      window.localStorage.setItem(MANUAL_CURRENCY_KEY, code);
    } catch {
      // ignore
    }
  }, []);

  const activeRate = rates[currency] ?? 1;

  const formatPrice = useCallback(
    (usdAmount: number) => formatLocalPrice(usdAmount, currency, activeRate),
    [currency, activeRate],
  );

  // Build selectable currency list (popular + detected currency if not in popular)
  const availableCurrencies: CurrencyOption[] = (() => {
    const list = POPULAR_CURRENCIES.filter((c) => c.code === "USD" || Boolean(rates[c.code]));
    if (currency && !list.some((c) => c.code === currency) && rates[currency]) {
      list.unshift({ code: currency, label: currency, country: detectedCountry });
    }
    return list;
  })();

  return {
    currency,
    setCurrency,
    detectedCountry,
    rate: activeRate,
    isLoading,
    rateUpdatedAt,
    formatPrice,
    availableCurrencies,
  };
}
