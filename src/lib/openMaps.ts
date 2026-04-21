// Force-open the EXACT Diamond Resort listing's "Write a Review" page.

const LAT = 25.3006807;
const LNG = 85.4769175;
const LABEL = "Diamond Resort";
const Q = encodeURIComponent(LABEL);

const PLACE_ID = "ChIJSpgs0wCN8jkRIo1zPTxjVL8";

const WRITE_REVIEW_URL = `https://search.google.com/local/writereview?placeid=${PLACE_ID}`;

const PLACE_URL =
  "https://www.google.com/maps/place/Diamond+resort/@25.3006807,85.4769175,18z/data=!4m6!3m5!1s0x39f28d000d6c984b:0xbf54633c3d738d22!8m2!3d25.3006807!4d85.4769175!16s%2Fg%2F11yq30jjxt?hl=en";

const SEARCH_BY_COORDS = `https://www.google.com/maps/search/?api=1&query=${LAT},${LNG}`;
const SHORT_LINK = "https://maps.app.goo.gl/8N6vzQp4xgLyqhWy7";

function openUrl(url: string, newTab = false): void {
  if (newTab) {
    const w = window.open(url, "_blank", "noopener,noreferrer");
    if (!w) window.location.href = url;
    return;
  }
  window.location.href = url;
}

export function openResortInNativeMaps(): void {
  if (typeof window === "undefined") return;
  const ua = navigator.userAgent || "";
  const isAndroid = /android/i.test(ua);
  const isIOS =
    /iphone|ipad|ipod/i.test(ua) ||
    (/Mac/.test(ua) && "ontouchend" in document);

  if (isAndroid) {
    const intent =
      `intent://review?placeid=${PLACE_ID}` +
      `#Intent;scheme=https;package=com.google.android.apps.maps;` +
      `S.browser_fallback_url=${encodeURIComponent(WRITE_REVIEW_URL)};end`;
    const geo = `geo:${LAT},${LNG}?q=${LAT},${LNG}(${Q})`;
    try {
      openUrl(intent);
      window.setTimeout(() => openUrl(WRITE_REVIEW_URL), 600);
      window.setTimeout(() => openUrl(geo), 1400);
    } catch {
      openUrl(WRITE_REVIEW_URL);
    }
    return;
  }

  if (isIOS) {
    const gmaps = `comgooglemaps://?q=${LAT},${LNG}(${Q})&center=${LAT},${LNG}&zoom=18`;
    try {
      openUrl(WRITE_REVIEW_URL);
      window.setTimeout(() => openUrl(gmaps), 700);
      window.setTimeout(() => openUrl(SEARCH_BY_COORDS), 1500);
    } catch {
      openUrl(WRITE_REVIEW_URL);
    }
    return;
  }

  try {
    openUrl(WRITE_REVIEW_URL, true);
  } catch {
    try {
      openUrl(PLACE_URL, true);
    } catch {
      try {
        openUrl(SEARCH_BY_COORDS, true);
      } catch {
        openUrl(SHORT_LINK, true);
      }
    }
  }
}
