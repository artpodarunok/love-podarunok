// Marketing consent and Meta events for the two steps of the order form.
(function () {
  "use strict";
  if (location.hostname !== "love-podarunok.vercel.app" || window.krtMetaInstalled) return;
  window.krtMetaInstalled = true;
  const id = "1460462475463961";
  const key = "cookie_consent_advertising";
  let initialized = false, viewed = false, sent = false;

  function choice() {
    if (navigator.globalPrivacyControl === true) return "denied";
    try {
      const item = JSON.parse(localStorage.getItem(key));
      if (item?.choice === "denied") return "denied";
      if (item?.choice === "granted" && item.meta === true &&
          Number.isFinite(item.at) && Date.now() - item.at < 365 * 86400000) return "granted";
    } catch (_) { return "denied"; }
    return null;
  }

  function refresh() {
    if (choice() !== "granted") {
      if (initialized) window.fbq("consent", "revoke");
      return;
    }
    if (!initialized) {
      if (!window.fbq) {
        const fbq = window.fbq = function () {
          fbq.callMethod ? fbq.callMethod.apply(fbq, arguments) : fbq.queue.push(arguments);
        };
        window._fbq = window._fbq || fbq;
        fbq.push = fbq;
        fbq.loaded = true;
        fbq.version = "2.0";
        fbq.queue = [];
        const tag = document.createElement("script");
        tag.async = true;
        tag.src = "https://connect.facebook.net/en_US/fbevents.js";
        document.head.appendChild(tag);
      }
      window.fbq("set", "autoConfig", false, id);
      window.fbq("init", id);
      initialized = true;
    }
    window.fbq("consent", "grant");
    if (!viewed) {
      window.fbq("trackSingle", id, "PageView");
      viewed = true;
    }
  }

  // The thank-you page consumes the one-time order receipt before this event.
  window.addEventListener("krt-order-confirmed", function (event) {
    if (sent || !/^\/thank-you(?:\.html)?\/?$/.test(location.pathname) ||
        !event.detail || !event.detail.permitted || choice() !== "granted" ||
        !/^[a-f0-9-]{36}$/i.test(event.detail.id)) return;
    refresh();
    sent = true;
    window.fbq("trackSingle", id, "Lead", {}, {eventID: event.detail.id});
  });
  window.addEventListener("consent-change", refresh);
  window.addEventListener("storage", (e) => {
    if (!e.key || e.key === key) refresh();
  });
  refresh();

  window.dispatchEvent(new Event("krt-meta-ready"));
  function setupChoice() {
    if (navigator.globalPrivacyControl === true || !document.body) return;
    const host = document.createElement("div");
    host.id = "krt-ad-consent";
    const root = host.attachShadow({mode:"open"});
    root.innerHTML = `<style>
      :host{font:14px/1.4 system-ui,sans-serif;color:#342633}
      section{position:fixed;bottom:14px;left:14px;width:min(355px,calc(100vw - 94px));background:#fff;
        border:1px solid #eadbe3;border-radius:16px;padding:14px;box-shadow:0 6px 25px #35132f22;z-index:1000;box-sizing:border-box}
      a{color:#8b2258}button{font:inherit;cursor:pointer;border:1px solid #8b2258;color:#832052;background:#fff;
        border-radius:18px;padding:7px 11px}nav{display:flex;gap:7px;margin-top:10px;flex-wrap:wrap}
      nav button{flex:1}#save{background:#862354;color:white}#change{display:block;margin:8px auto 16px;font-size:12px}
      [hidden]{display:none!important}
      @media(max-width:450px){section{font-size:12px;bottom:8px;left:8px;width:calc(100vw - 78px);padding:10px}nav button{padding:7px}}
    </style>
    <section role="region" aria-label="Рекламні cookies" hidden>Дозволити рекламні cookies Google Ads та Meta, щоб ми бачили, які оголошення приводять до заявок? Відмова не вплине на замовлення. <a href="/privacy" target="_blank" rel="noopener">Докладніше</a>
    <nav><button id="no">Відхилити</button><button id="save">Дозволити</button></nav></section>
    <button id="change">Налаштування cookies</button>`;
    const panel = root.querySelector("section");
    function save(value) {
      try {
        localStorage.setItem(key, JSON.stringify({choice:value, at:Date.now(), meta:true}));
      } catch (_) {
        if (initialized) window.fbq("consent", "revoke");
      }
      panel.hidden = true;
      window.dispatchEvent(new Event("consent-change"));
    }
    root.querySelector("#no").onclick = () => save("denied");
    root.querySelector("#save").onclick = () => save("granted");
    root.querySelector("#change").onclick = () => { panel.hidden = false; };
    panel.hidden = choice() !== null || location.pathname !== "/";
    document.body.appendChild(host);
  }
  if (document.readyState === "complete") setupChoice();
  else window.addEventListener("load", setupChoice, {once:true});
})();