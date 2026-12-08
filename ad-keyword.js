(function () {
  var STORAGE_KEY = "podarunok_ad";

  function clean(value) {
    if (!value) return "";
    var text = String(value).replace(/\+/g, " ").trim();
    try {
      text = decodeURIComponent(text);
    } catch (e) {}
    text = text.replace(/[\u0000-\u001F\u007F]/g, "").trim();
    if (!text || text.charAt(0) === "{" || text === "(not set)" || text === "(not provided)") return "";
    return text.slice(0, 200);
  }

  function readIncoming() {
    var params = new URLSearchParams(window.location.search);
    var keyword = clean(
      params.get("utm_term") || params.get("keyword") || params.get("kw") || params.get("utm_keyword"),
    );
    var matchtype = clean(params.get("matchtype") || params.get("utm_matchtype"));
    var campaign = clean(params.get("utm_campaign") || params.get("campaign"));
    var source = (params.get("utm_source") || "").toLowerCase();
    var medium = (params.get("utm_medium") || "").toLowerCase();
    var fromGoogleAds = Boolean(
      params.get("gclid") ||
        params.get("gbraid") ||
        params.get("wbraid") ||
        (source === "google" && (medium === "cpc" || medium === "ppc" || medium === "paid")),
    );
    if (!keyword && !matchtype && !campaign && !fromGoogleAds) return null;
    return {
      keyword: keyword,
      matchtype: matchtype,
      campaign: campaign,
      fromGoogleAds: fromGoogleAds,
    };
  }

  try {
    var incoming = readIncoming();
    if (incoming) sessionStorage.setItem(STORAGE_KEY, JSON.stringify(incoming));
  } catch (e) {}

  function storedAd() {
    try {
      var raw = sessionStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      var data = JSON.parse(raw);
      if (!data || typeof data !== "object") return null;
      return data;
    } catch (e) {
      return null;
    }
  }

  var originalFetch = window.fetch;
  if (typeof originalFetch !== "function") return;

  window.fetch = function (input, init) {
    try {
      var url = typeof input === "string" ? input : input && input.url ? input.url : "";
      if (url.indexOf("/api/order") !== -1 && init && typeof init.body === "string") {
        var ad = storedAd();
        if (ad && (ad.keyword || ad.fromGoogleAds)) {
          var body = JSON.parse(init.body);
          if (ad.keyword) body.keyword = ad.keyword;
          if (ad.matchtype) body.matchtype = ad.matchtype;
          if (ad.campaign) body.campaign = ad.campaign;
          if (ad.fromGoogleAds) body.fromGoogleAds = true;
          init = Object.assign({}, init, { body: JSON.stringify(body) });
        }
      }
    } catch (e) {}
    return originalFetch.call(this, input, init);
  };
})();
