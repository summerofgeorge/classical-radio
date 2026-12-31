const id = GA_ID;
const site = "classicalradio.stringfestanalytics.com";
export const configured =
  /^G-[A-Z0-9]{6,16}$/.test(id) && location.hostname === site;
let active = false;
const url = () => location.origin + location.pathname;
export function track(event, fields = {}) {
  if (active)
    window.gtag("event", event, {
      ...fields,
      page_location: url(),
      page_referrer: "",
      page_title: "Classical Radio Watch",
    });
}
export function consent(allowed) {
  if (!configured) return;
  window["ga-disable-" + id] = !allowed;
  if (!allowed) {
    active = false;
    window.gtag?.("consent", "update", { analytics_storage: "denied" });
    return;
  }
  if (active) return;
  active = true;
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () {
    window.dataLayer.push(arguments);
  };
  window.gtag("consent", "default", {
    analytics_storage: "denied",
    ad_storage: "denied",
    ad_user_data: "denied",
    ad_personalization: "denied",
  });
  window.gtag("consent", "update", { analytics_storage: "granted" });
  if (!document.getElementById("radio-tag")) {
    window.gtag("js", new Date());
    window.gtag("config", id, {
      send_page_view: false,
      cookie_domain: site,
      cookie_prefix: "crw",
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      page_location: url(),
      page_referrer: "",
    });
    const script = document.createElement("script");
    script.id = "radio-tag";
    script.async = true;
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + id;
    document.head.append(script);
  }
}
