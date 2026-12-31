/* Rozaneh bootstrap — wires the components and starts the app.
   Init order mirrors the original single-file script: themes first (seasonal
   background), then go-to-date, then the rest; the boot render sequence is
   unchanged (today, calendar, prices, add panel, live refresh, 10-min timer). */
import { initHero } from "./components/Hero.js";
import { initCalendar, renderCal } from "./components/Calendar.js";
import { renderToday } from "./components/QuoteCard.js";
import { initGoToDate } from "./components/GoToDate.js";
import { initThemes } from "./components/Themes.js";
import { renderPrices } from "./components/PriceGrid.js";
import { renderAdd, initAddPanel } from "./components/AddPanel.js";
import { initTabs } from "./components/Tabs.js";
import { initChartModal } from "./components/ChartModal.js";
import { initConverter } from "./components/Converter.js";
import { refreshPrices } from "./lib/prices.js";
import { initWeather } from "./lib/weather.js";
import { initHalMan } from "./components/HalMan.js";

initThemes();
initGoToDate();
initHero();
initCalendar();
initTabs();
initAddPanel();
initChartModal();
initConverter();
initHalMan();

renderToday(); renderCal(); renderPrices(); renderAdd();
initWeather();
refreshPrices();
setInterval(refreshPrices, 10 * 60 * 1000);
/* Service worker: after one online visit, the app opens offline too */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', function(){
    navigator.serviceWorker.register('sw.js').catch(function(){});
  });
}
