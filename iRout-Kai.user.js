// ==UserScript==
// @name         iRout-Kai
// @namespace    irout-kai
// @version      3.13
// @description  Route name + item count on every Overview square, slip priorities, a stats panel, and a recall button for Held, Stowed and Problem Solve.
// @match        *://*/*
// @run-at       document-start
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_xmlhttpRequest
// @connect      rodeo-iad.amazon.com
// @connect      picking-console.na.picking.aft.a2z.com
// @connect      na.ssd-route-sheet-ui.gsf.a2z.com
// @connect      nominatim.openstreetmap.org
// @connect      api.open-meteo.com
// @connect      api.weather.gc.ca
// @updateURL    https://raw.githubusercontent.com/kaiariai/iRout-Kai/main/iRout-Kai.user.js
// @downloadURL  https://raw.githubusercontent.com/kaiariai/iRout-Kai/main/iRout-Kai.user.js
// ==/UserScript==

(function () {
    'use strict';

    const DONE = 'data-tm-done';
    const RAW = 'data-tm-raw';
    const PANEL_ID = 'tm-panel';
    const LS_KEY = 'iroutkai.priorityMap.v1';
    const HELD_KEY = 'irout.held.v1';

    const clean = (t) => (t || '').replace(/\s+/g, ' ').trim();
    const zc = (n) => (n === 0 ? ' tm-zero' : '');

    // ---------- styles ----------
    const style = document.createElement('style');
    style.textContent = `
        .tm-name {
            font-size: 13px !important; line-height: 1.1 !important; font-weight: 800 !important;
            color: #fff !important; text-shadow: 0 1px 2px rgba(0,0,0,0.45) !important;
            white-space: nowrap !important; pointer-events: none !important;
        }
        .tm-pillrow {
            display: inline-flex !important; gap: 3px !important; align-items: center !important;
            pointer-events: none !important; margin-top: 1px !important;
        }
        .tm-pill {
            background: rgba(0,0,0,0.45) !important; border-radius: 3px !important;
            padding: 0 5px !important; font-size: 11px !important; line-height: 1.45 !important;
            font-weight: 800 !important; color: #fff !important; white-space: nowrap !important;
        }
        .tm-count {
            font-size: 11px !important; line-height: 1.1 !important; font-weight: 800 !important;
            color: #fff !important; text-shadow: 0 1px 2px rgba(0,0,0,0.45) !important;
            background: transparent !important; padding: 0 !important; margin-top: 0 !important;
            white-space: nowrap !important; pointer-events: none !important;
        }
        #${PANEL_ID} {
            display: flex !important; gap: 6px !important; margin-left: 10px !important; flex-wrap: nowrap !important;
            align-items: stretch !important; font-family: system-ui, sans-serif !important;
            order: 999 !important; flex-shrink: 0 !important;
        }
        .tm-box {
            border-radius: 12px !important; padding: 8px 10px !important; overflow: hidden !important;
            background: rgba(255,255,255,0.55) !important; border: 1px solid rgba(255,255,255,0.7) !important;
            box-shadow: inset 0 1px 0 rgba(255,255,255,0.8), 0 6px 18px rgba(16,24,40,0.10) !important;
            backdrop-filter: blur(8px) !important; -webkit-backdrop-filter: blur(8px) !important;
        }
        .tm-itemsbox {
            display: flex !important; flex-direction: column !important; justify-content: flex-start !important;
            gap: 2px !important; min-width: 132px !important;
        }
        .tm-itemsbox .tm-ipill { line-height: 1.35 !important; }
        .tm-itemrow {
            display: flex !important; align-items: center !important; justify-content: space-between !important;
            gap: 10px !important; font-size: 12px !important; color: #16191f !important;
        }
        .tm-itemrow b { font-weight: 700 !important; white-space: nowrap !important; }
        .tm-ipill {
            border-radius: 999px !important; padding: 0 9px !important; font-size: 11.5px !important;
            font-weight: 800 !important; line-height: 1.7 !important; color: #fff !important;
        }
        .tm-ipill-blue {
            background: rgba(64,166,214,0.88) !important; border: 1px solid rgba(64,166,214,0.9) !important;
            text-shadow: 0 1px 2px rgba(0,60,90,0.35) !important;
        }
        .tm-ipill-green {
            background: rgba(146,192,28,0.9) !important; border: 1px solid rgba(146,192,28,0.95) !important;
            text-shadow: 0 1px 2px rgba(60,80,0,0.4) !important;
        }
        .tm-ipill-purple {
            background: rgba(126,87,213,0.92) !important; border: 1px solid rgba(126,87,213,0.95) !important;
            text-shadow: 0 1px 2px rgba(40,0,90,0.4) !important;
        }
        .tm-psbox { display: flex !important; flex-direction: column !important; min-width: 218px !important; }
        .tm-psrows { overflow-y: auto !important; overflow-x: hidden !important; height: 74px !important; }
        .tm-psrow {
            display: flex !important; align-items: center !important; gap: 5px !important;
            font-size: 11.5px !important; color: #16191f !important; min-height: 19px !important;
        }
        .tm-psname { flex: 1 1 auto !important; white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important; }
        .tm-psnum { width: 40px !important; flex: none !important; text-align: center !important; }
        .tm-psrow .tm-ipill { display: inline-block !important; min-width: 26px !important; text-align: center !important; padding: 0 6px !important; line-height: 1.5 !important; font-size: 10.5px !important; }
        .tm-psfix { border-left: 1.5px solid rgba(0,0,0,0.14) !important; }
        .tm-drvbox { display: flex !important; flex-direction: column !important; overflow-x: hidden !important; flex: none !important; align-self: stretch !important; padding: 10px !important; min-width: 182px !important; box-sizing: content-box !important; }
        .tm-drvhead .tm-drvnum:last-child, .tm-drvrow .tm-drvnum:last-child { text-align: right !important; }
        .tm-pribox .tm-drvtitle { margin-bottom: 7px !important; }
        .tm-pickbox { display: flex !important; flex-direction: column !important; min-width: 212px !important; }
        .tm-pickhead { display: flex !important; align-items: center !important; gap: 10px !important; margin-bottom: 4px !important; }
        .tm-picklegend { margin-left: auto !important; }
        .tm-clickable { cursor: pointer !important; }
        .tm-clickable:hover { filter: brightness(1.12) !important; }
        .tm-picktable { width: 100% !important; border-collapse: collapse !important; }
        .tm-picktable th { font-size: 10.5px !important; font-weight: 800 !important; letter-spacing: 0.04em !important; text-transform: uppercase !important; color: #5b6670 !important; padding: 1px 2px 4px !important; text-align: center !important; border-bottom: 1px solid rgba(22,25,31,0.10) !important; }
        .tm-picktable th:first-child { text-align: left !important; border-right: 1px solid rgba(22,25,31,0.10) !important; padding-right: 6px !important; }
        .tm-picktable td { padding: 3px 2px !important; text-align: center !important; }
        .tm-picktable td.tm-cpt { text-align: left !important; font-size: 11.5px !important; font-weight: 700 !important; color: #16191f !important; white-space: nowrap !important; padding-right: 6px !important; border-right: 1px solid rgba(22,25,31,0.10) !important; }
        .tm-picktable td.tm-cpt.tm-clickable:hover { text-decoration: underline !important; }
        .tm-splitpill { display: inline-flex !important; border-radius: 999px !important; overflow: hidden !important; font-size: 11.5px !important; font-weight: 800 !important; line-height: 1.55 !important; }
        .tm-splitpill > span { padding: 0 7px !important; min-width: 14px !important; text-align: center !important; }
        .tm-split-cream { background: rgba(240,205,140,0.95) !important; color: #16191f !important; }
        .tm-split-black { background: #16191f !important; color: #fff !important; }
        .tm-split-grey { background: rgba(107,114,128,0.92) !important; color: #fff !important; }
        .tm-split-red { background: rgba(238,45,62,0.92) !important; color: #fff !important; }
        .tm-split-zero { opacity: 0.35 !important; }
        .tm-zero { opacity: 0.35 !important; }
        .tm-legendpill { font-size: 10px !important; line-height: 1.6 !important; }
        .tm-pickhint { font-size: 11.5px !important; color: #5b6670 !important; padding: 4px 0 !important; }
        #irout-info { background: none !important; border: none !important; padding: 0 2px !important; cursor: pointer !important; display: inline-flex !important; flex-direction: column !important; align-items: center !important; vertical-align: middle !important; margin-left: 8px !important; line-height: 1 !important; }
        #irout-info .tm-info-i { font-family: Georgia, serif !important; font-style: italic !important; font-weight: 700 !important; font-size: 21px !important; color: #16191f !important; }
        #irout-info img { width: 24px !important; height: 7px !important; margin-top: -3px !important; }
        #tm-tour { position: fixed !important; inset: 0 !important; background: rgba(15,20,30,0.45) !important; z-index: 99990 !important; display: flex !important; align-items: flex-end !important; justify-content: center !important; font-family: system-ui, sans-serif !important; }
        #tm-zoom { position: fixed !important; inset: 0 !important; background: rgba(15,20,30,0.45) !important; backdrop-filter: blur(5px) !important; z-index: 99980 !important; display: flex !important; align-items: center !important; justify-content: center !important; }
        .tm-drvtitle { cursor: pointer !important; }
        .tm-tour-card { position: relative !important; background: #fff !important; border-radius: 14px !important; padding: 16px 18px !important; margin: 26px 12px !important; max-width: 420px !important; width: 100% !important; box-shadow: 0 10px 30px rgba(0,0,0,0.30) !important; color: #16191f !important; }
        .tm-tour-card h3 { margin: 0 0 4px !important; font-size: 16px !important; }
        .tm-tour-card p { margin: 0 !important; font-size: 13px !important; line-height: 1.65 !important; color: #3c4450 !important; }
        .tm-tour-x { position: absolute !important; top: 8px !important; right: 12px !important; color: #8a93a1 !important; font-size: 18px !important; cursor: pointer !important; line-height: 1 !important; }
        [dir="rtl"] .tm-tour-x { right: auto !important; left: 12px !important; }
        .tm-tour-credit { margin-top: 10px !important; font-size: 12px !important; font-weight: 700 !important; color: #1b3a6b !important; }
        .tm-tour-langs { display: flex !important; flex-wrap: wrap !important; gap: 7px !important; margin-top: 12px !important; }
        .tm-tour-lang { border: 1.5px solid rgba(27,58,107,0.35) !important; color: #1b3a6b !important; border-radius: 999px !important; padding: 5px 13px !important; font-size: 13px !important; font-weight: 700 !important; cursor: pointer !important; background: #fff !important; }
        .tm-tour-lang:hover { background: #1b3a6b !important; color: #fff !important; }
        .tm-tour-step { font-size: 11px !important; font-weight: 800 !important; letter-spacing: .06em !important; color: #ee5fa2 !important; text-transform: uppercase !important; margin-bottom: 3px !important; }
        .tm-tour-foot { display: flex !important; align-items: center !important; justify-content: space-between !important; margin-top: 14px !important; }
        .tm-tour-dots { display: flex !important; gap: 5px !important; }
        .tm-tour-dot { width: 7px !important; height: 7px !important; border-radius: 50% !important; background: rgba(22,25,31,0.18) !important; }
        .tm-tour-dot.on { background: #ee5fa2 !important; }
        .tm-tour-btns { display: flex !important; gap: 8px !important; }
        .tm-tour-back { border: 1.5px solid rgba(22,25,31,0.25) !important; background: #fff !important; color: #16191f !important; border-radius: 8px !important; padding: 6px 14px !important; font-size: 13px !important; font-weight: 700 !important; cursor: pointer !important; }
        .tm-tour-next { border: none !important; background: #1b3a6b !important; color: #fff !important; border-radius: 8px !important; padding: 7px 18px !important; font-size: 13px !important; font-weight: 800 !important; cursor: pointer !important; }
        .tm-tour-hl { position: relative !important; z-index: 99991 !important; box-shadow: 0 0 0 3px #f27bb5, 0 6px 18px rgba(0,0,0,0.25) !important; }
        .tm-titlerow { display: flex !important; align-items: center !important; gap: 6px !important; }
        .tm-recallbtn { position: relative !important; display: inline-block !important; width: 16px !important; height: 17px !important; cursor: pointer !important; flex: none !important; }
        .tm-recallbtn img { position: absolute !important; left: 50% !important; transform: translateX(-50%) !important; }
        .tm-recallbtn .tm-orbit { position: absolute !important; inset: 0 !important; transform-origin: 8px 6px !important; display: block !important; }
        .tm-drvtitle { display: inline-block !important; align-self: flex-start !important; background: rgba(27,58,107,0.95) !important; color: #fff !important; font-size: 11px !important; font-weight: 800 !important; letter-spacing: .06em !important; text-transform: uppercase !important; padding: 2px 8px !important; border-radius: 6px !important; }
        .tm-drvrow.tm-drvclick { min-height: 28px !important; flex: 1 1 auto !important; }
        .tm-drvhead, .tm-drvrow { display: flex !important; align-items: center !important; gap: 1px !important; font-size: 11.5px !important; min-height: 19px !important; }
        .tm-drvhead { font-size: 9px !important; color: #98a2b3 !important; font-weight: 700 !important; }
        .tm-drvname { flex: 0 0 86px !important; white-space: nowrap !important; font-weight: 600 !important; color: #16191f !important; }
        .tm-drvnum { width: 26px !important; flex: none !important; text-align: center !important; }
        .tm-drvnum .tm-ipill { display: inline-block !important; width: 26px !important; min-width: 26px !important; box-sizing: border-box !important; text-align: center !important; padding: 0 !important; line-height: 1.5 !important; font-size: 10.5px !important; }
        .tm-p-req { background: rgba(233,30,99,0.94) !important; border: 1px solid rgba(233,30,99,0.95) !important; }
        .tm-p-acc { background: rgba(34,150,20,0.96) !important; border: 1px solid rgba(34,150,20,0.96) !important; }
        .tm-p-pen { background: rgba(243,156,18,0.95) !important; border: 1px solid rgba(243,156,18,0.95) !important; text-shadow: 0 1px 2px rgba(90,55,0,0.35) !important; }
        .tm-drvclick { cursor: pointer !important; border-radius: 6px !important; }
        .tm-drvclick:hover { background: rgba(110,120,130,0.18) !important; }
        .tm-drvchev { color: #98a2b3 !important; font-weight: 400 !important; }
        .tm-drvback { cursor: pointer !important; color: #16191f !important; font-weight: 500 !important; font-size: 13.5px !important; padding: 1px 6px !important; margin-left: -6px !important; border-radius: 6px !important; }
        .tm-drvback:hover { background: rgba(110,120,130,0.18) !important; }
        .tm-drvrows { overflow-y: auto !important; overflow-x: hidden !important; height: 108px !important; }
        .tm-drvlist { width: 182px !important; }
        .tm-splitpill { margin-left: auto !important; display: inline-flex !important; border-radius: 999px !important; overflow: hidden !important; font-size: 10.5px !important; font-weight: 800 !important; color: #fff !important; line-height: 1.5 !important; flex: none !important; }
        .tm-splitpill span { padding: 1px 8px !important; }
        .tm-drvlist .tm-drvrows { flex: 1 1 auto !important; height: auto !important; min-height: 0 !important; }
        .tm-dlist-row { display: flex !important; align-items: center !important; gap: 6px !important; min-height: 20px !important; padding: 0 2px !important; border-radius: 6px !important; }
        .tm-dlist-row:hover { background: rgba(110,120,130,0.14) !important; }
        .tm-dlist-name { flex: 1 1 0 !important; width: 0 !important; min-width: 0 !important; font-size: 12px !important; font-weight: 600 !important; color: #16191f !important; white-space: nowrap !important; overflow: hidden !important; text-overflow: ellipsis !important; }
        .tm-dlist-st { flex: 0 0 62px !important; margin-left: auto !important; text-align: center !important; font-size: 9.5px !important; font-weight: 800 !important; color: #fff !important; border-radius: 999px !important; padding: 2px 0 !important; line-height: 1.35 !important; white-space: nowrap !important; overflow: hidden !important; }
        .tm-st-drive { background: rgba(43,108,176,0.95) !important; }
        .tm-st-pend { background: rgba(243,156,18,0.95) !important; }
        .tm-st-in { background: rgba(34,150,20,0.96) !important; }
        .tm-st-abs { background: rgba(238,45,62,0.92) !important; }
        .tm-st-done { background: rgba(107,114,128,0.92) !important; }
        .tm-st-other { background: rgba(128,90,213,0.92) !important; }
        .tm-drvhint { font-size: 11px !important; color: #5b6670 !important; padding: 6px 0 !important; }
        .tm-empty-logo { display: flex !important; align-items: center !important; justify-content: center !important; }
        .tm-logo { position: relative !important; width: 46px !important; height: 46px !important; flex: none !important; }
        .tm-logo-x {
            position: absolute !important; left: 50% !important; top: 2px !important;
            width: 26px !important; height: 26px !important; margin-left: -13px !important;
            animation: iroutspin 5s linear infinite !important;
        }
        .tm-logo-sm { position: absolute !important; left: 50% !important; top: 29px !important; width: 28px !important; margin-left: -14px !important; }
        @keyframes iroutspin { to { transform: rotate(-360deg); } }
        /* Compact route rows: the site's cells carry a tall empty band
           under the chips. Only the table holding the route squares is
           tagged (in run), and only its cells are squeezed. */
        .tm-compact-table td, .tm-compact-table th {
            padding-top: 2px !important; padding-bottom: 2px !important;
            line-height: 1.25 !important;
        }
        .tm-compact-table .html-tooltip {
            margin-top: 0 !important; margin-bottom: 0 !important;
            padding-top: 0 !important; padding-bottom: 0 !important;
        }
        .tm-pshead { font-size: 9px !important; color: #98a2b3 !important; font-weight: 700 !important; }
        .tm-pstotal { border-top: 1px solid rgba(0,0,0,0.08) !important; margin-top: 2px !important; padding-top: 2px !important; font-weight: 700 !important; }
        .tm-ipill-grey {
            background: rgba(107,114,128,0.92) !important; border: 1px solid rgba(107,114,128,0.95) !important;
            text-shadow: 0 1px 2px rgba(30,30,30,0.4) !important;
        }
        .tm-ipill-purple {
            background: rgba(128,90,213,0.92) !important; border: 1px solid rgba(128,90,213,0.95) !important;
            text-shadow: 0 1px 2px rgba(50,20,90,0.35) !important;
        }
        .tm-ipill-pink {
            background: rgba(233,30,99,0.94) !important; border: 1px solid rgba(233,30,99,0.95) !important;
            text-shadow: 0 1px 2px rgba(90,0,40,0.35) !important;
        }
        .tm-ipill-yellow {
            background: #ffd21f !important; border: 1px solid rgba(230,190,20,0.9) !important;
            color: #4a3500 !important; text-shadow: none !important;
        }
        .tm-ipill-orange {
            background: rgba(243,156,18,0.95) !important; border: 1px solid rgba(243,156,18,0.95) !important;
            text-shadow: 0 1px 2px rgba(90,55,0,0.35) !important;
        }
        .tm-pribox { display: flex !important; flex-direction: column !important; }
        .tm-pricols {
            display: flex !important; flex-direction: row !important; flex-wrap: wrap !important;
            gap: 2px 14px !important; align-content: flex-start !important; flex: 0 0 auto !important;
            height: 112px !important; max-width: 138px !important;
            overflow-x: auto !important; overflow-y: hidden !important;
        }
        .tm-prirow {
            height: 17px !important; min-height: 17px !important;
            display: flex !important; align-items: center !important; justify-content: space-between !important;
            gap: 8px !important; width: 62px !important; font-size: 11.5px !important; color: #16191f !important;
        }
        .tm-prirow b { font-weight: 700 !important; }
        .tm-pricount {
            background: rgba(238,45,62,0.9) !important; color: #fff !important;
            border-radius: 999px !important;
            padding: 0 7px !important; font-size: 10.5px !important; font-weight: 700 !important;
            line-height: 1.5 !important;
        }

        #irout-report-btn { background: none !important; border: none !important; padding: 0 2px !important; cursor: pointer !important; display: inline-flex !important; flex-direction: column !important; align-items: center !important; vertical-align: middle !important; margin-left: 4px !important; line-height: 1 !important; }
        #irout-report-btn .tm-info-r { font-family: Georgia, serif !important; font-style: italic !important; font-weight: 700 !important; font-size: 21px !important; color: #16191f !important; }
        #irout-report-btn img { width: 24px !important; height: 7px !important; margin-top: -3px !important; }
        .tm-statbox { width: 240px !important; min-height: 110px !important; align-self: stretch !important; flex: none !important; box-sizing: border-box !important; border-radius: 12px !important; padding: 6px 8px !important; background: rgba(255,255,255,0.95) !important; border: 1px solid rgba(22,25,31,0.10) !important; display: flex !important; flex-direction: column !important; justify-content: space-between !important; font-family: system-ui, sans-serif !important; color: #16191f !important; order: 1 !important; }
        .tm-stat-top { display: flex !important; gap: 4px !important; align-items: stretch !important; flex: 1 !important; }
        .tm-stat-side { flex: 1 !important; text-align: center !important; border-radius: 7px !important; padding: 2px 0 !important; background: linear-gradient(160deg, rgba(205,213,225,0.5), rgba(175,186,202,0.5)) !important; border: 1.5px solid rgba(22,25,31,0.12) !important; white-space: nowrap !important; font-weight: 800 !important; position: relative !important; box-shadow: inset 0 1px 0 rgba(255,255,255,0.6) !important; display: flex !important; flex-direction: column !important; justify-content: center !important; }
        .tm-stat-mid { flex: 1.05 !important; border-radius: 7px !important; padding: 2px 12px !important; background: linear-gradient(160deg, rgba(205,213,225,0.5), rgba(175,186,202,0.5)) !important; border: 1.5px solid rgba(22,25,31,0.12) !important; white-space: nowrap !important; font-weight: 800 !important; position: relative !important; overflow: hidden !important; box-shadow: inset 0 1px 0 rgba(255,255,255,0.6) !important; display: flex !important; align-items: center !important; justify-content: center !important; gap: 5px !important; }
        .tm-stat-side .tm-sl { font-size: 8.5px !important; letter-spacing: 0.5px !important; color: #3c4654 !important; line-height: 1.25 !important; }
        .tm-stat-side .tm-sv { font-size: 14.3px !important; line-height: 1.15 !important; }
        .tm-stat-temp { font-size: 14.3px !important; line-height: 1 !important; }
        .tm-stat-div { width: 1.5px !important; align-self: stretch !important; background: rgba(22,25,31,0.14) !important; border-radius: 2px !important; }
        .tm-stat-min { display: flex !important; flex-direction: column !important; justify-content: center !important; gap: 1px !important; font-size: 9.1px !important; color: #3c4654 !important; text-align: left !important; }
        .tm-stat-min b { color: #16191f !important; font-size: 11.1px !important; }
        .tm-stat-flake { position: absolute !important; top: -12px !important; color: #fff !important; text-shadow: 0 1px 3px rgba(0,0,0,0.35) !important; animation: tmstatfall linear infinite !important; z-index: 2 !important; pointer-events: none !important; }
        @keyframes tmstatfall { 0% { transform: translate(0,-3px) rotate(0); opacity: 0; } 15% { opacity: 1; } 85% { opacity: 1; } 100% { transform: translate(-7px,44px) rotate(140deg); opacity: 0; } }
        .tm-stat-rain { position: absolute !important; top: -10px !important; width: 1.5px !important; height: 9px !important; background: rgba(70,130,200,0.75) !important; border-radius: 2px !important; animation: tmstatrain linear infinite !important; z-index: 2 !important; pointer-events: none !important; }
        @keyframes tmstatrain { 0% { transform: translate(0,-2px); opacity: 0; } 15% { opacity: 1; } 85% { opacity: 1; } 100% { transform: translate(-4px,46px); opacity: 0; } }
        .tm-stat-sun { position: absolute !important; top: 2px !important; right: 4px !important; font-size: 14.3px !important; animation: tmstatspin 9s linear infinite !important; z-index: 2 !important; pointer-events: none !important; }
        @keyframes tmstatspin { to { transform: rotate(360deg); } }
        .tm-stat-cloud { position: absolute !important; top: 1px !important; right: 4px !important; font-size: 14.3px !important; z-index: 2 !important; pointer-events: none !important; }
        .tm-stat-hat { position: absolute !important; top: -10px !important; right: -7px !important; width: 22px !important; height: 17px !important; transform: rotate(16deg) !important; z-index: 3 !important; filter: drop-shadow(0 2px 3px rgba(22,25,31,0.25)) !important; pointer-events: none !important; }
        .tm-stat-big { display: flex !important; gap: 4px !important; flex: 1.2 !important; }
        .tm-stat-cell { flex: 1 !important; display: flex !important; flex-direction: column !important; justify-content: center !important; text-align: center !important; border-radius: 7px !important; padding: 2px 0 !important; box-shadow: inset 0 1px 0 rgba(255,255,255,0.55), 0 2px 5px rgba(22,25,31,0.15) !important; white-space: nowrap !important; position: relative !important; overflow: hidden !important; }
        .tm-stat-cell .tm-sl { font-size: 8.5px !important; font-weight: 800 !important; letter-spacing: 0.5px !important; color: #fff !important; text-shadow: 0 1px 3px rgba(0,0,0,0.4) !important; }
        .tm-stat-cell .tm-sv { font-size: 22.1px !important; font-weight: 800 !important; line-height: 1.1 !important; color: #fff !important; text-shadow: 0 2px 4px rgba(0,0,0,0.45) !important; }
        .tm-stat-line { border: none !important; border-top: 1.5px solid rgba(22,25,31,0.14) !important; margin: 0 !important; }
        .tm-stat-grid { display: grid !important; grid-template-columns: repeat(4, 1fr) !important; gap: 3px !important; flex: 1 !important; }
        .tm-stat-g { display: flex !important; flex-direction: column !important; justify-content: center !important; text-align: center !important; border-radius: 6px !important; padding: 1px 0 !important; box-shadow: inset 0 1px 0 rgba(255,255,255,0.55), 0 2px 4px rgba(22,25,31,0.13) !important; white-space: nowrap !important; }
        .tm-stat-g .tm-sl { font-size: 7.8px !important; font-weight: 800 !important; color: #fff !important; text-shadow: 0 1px 3px rgba(0,0,0,0.4) !important; }
        .tm-stat-g .tm-sv { font-size: 13.0px !important; font-weight: 800 !important; color: #fff !important; text-shadow: 0 2px 4px rgba(0,0,0,0.45) !important; }
        #tm-report-ov { position: fixed !important; inset: 0 !important; background: rgba(15,20,30,0.45) !important; z-index: 99992 !important; display: flex !important; align-items: center !important; justify-content: center !important; font-family: system-ui, sans-serif !important; }
        .tm-report-card { box-sizing: border-box !important; background: #f4f6f9 !important; border: 1px solid rgba(22,25,31,0.12) !important; border-radius: 14px !important; padding: 14px !important; box-shadow: 0 12px 32px rgba(22,25,31,0.28) !important; color: #16191f !important; }
        .tm-report-row { display: flex !important; gap: 8px !important; width: 250px !important; align-items: center !important; margin-bottom: 8px !important; }
        .tm-report-field { flex: 1 !important; min-width: 0 !important; display: flex !important; align-items: center !important; gap: 5px !important; }
        .tm-report-field label { font-size: 11px !important; font-weight: 800 !important; white-space: nowrap !important; line-height: 1.15 !important; }
        .tm-report-field input { flex: 1 !important; min-width: 0 !important; box-sizing: border-box !important; border: 1.5px solid rgba(22,25,31,0.18) !important; border-radius: 8px !important; padding: 7px 8px !important; font-size: 14px !important; background: #fff !important; color: #16191f !important; }
        .tm-report-area { width: 250px !important; height: 110px !important; box-sizing: border-box !important; border: 1.5px solid rgba(22,25,31,0.18) !important; border-radius: 9px !important; padding: 8px 10px !important; font-size: 13px !important; background: #fff !important; color: #16191f !important; resize: none !important; font-family: inherit !important; margin-top: 4px !important; }
        .tm-report-area::placeholder { color: rgba(22,25,31,0.35) !important; font-weight: 700 !important; }
        .tm-report-btns { display: flex !important; gap: 8px !important; margin-top: 12px !important; width: 250px !important; }
        .tm-report-go { flex: 1 !important; border: none !important; border-radius: 9px !important; padding: 9px 0 !important; font-size: 12.5px !important; font-weight: 800 !important; background: #1b2a4a !important; color: #fff !important; cursor: pointer !important; white-space: nowrap !important; }
        .tm-report-cancel { flex: 1 !important; border: 1.5px solid rgba(22,25,31,0.18) !important; border-radius: 9px !important; padding: 9px 0 !important; font-size: 12.5px !important; font-weight: 700 !important; background: #fff !important; color: #16191f !important; cursor: pointer !important; }
        .tm-report-ask { text-align: center !important; }
        .tm-report-ask .tm-q { font-size: 13px !important; font-weight: 800 !important; margin-bottom: 12px !important; white-space: nowrap !important; }
        .tm-report-ask .tm-report-btns { margin-top: 0 !important; }
        .tm-report-toast { position: fixed !important; bottom: 22px !important; left: 50% !important; transform: translateX(-50%) !important; background: #16191f !important; color: #fff !important; font-size: 13px !important; font-weight: 700 !important; border-radius: 999px !important; padding: 9px 18px !important; z-index: 99993 !important; font-family: system-ui, sans-serif !important; box-shadow: 0 8px 24px rgba(0,0,0,0.3) !important; }
        @media print { #${PANEL_ID} { display: none !important; } }
    `;
    if (document.head) document.head.appendChild(style);
    else document.addEventListener('DOMContentLoaded', () => { if (document.head) document.head.appendChild(style); });


    // Site codes are read from the page itself and kept only in this
    // system's Tampermonkey storage; none is written in this file.
    const CODES_KEY = 'irout.codes.v1';
    function savedCodes() {
        let v = null;
        try { if (typeof GM_getValue === 'function') v = GM_getValue(CODES_KEY, null); } catch (e) {}
        if (!v) { try { v = localStorage.getItem(CODES_KEY); } catch (e) {} }
        try { return v ? JSON.parse(v) : {}; } catch (e) { return {}; }
    }
    function harvestCodes() {
        const codes = savedCodes();
        try {
            const html = document.documentElement ? document.documentElement.innerHTML : '';
            const text = document.body ? document.body.innerText : '';
            const station = /station_code=([A-Z]{3}\d)/.exec(html) || /stations\/([A-Z]{3}\d)/.exec(html) ||
                /stationCode["']?\s*[:=]\s*["']([A-Z]{3}\d)["']/.exec(html) || /nodeId["']?\s*[:=]\s*["']([A-Z]{3}\d)["']/.exec(html);
            if (station) codes.station = station[1];
            const all = text.match(/\b[A-Z]{3}\d\b/g) || [];
            const counts = {};
            all.forEach((c) => { counts[c] = (counts[c] || 0) + 1; });
            const ranked = Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
            const fc = ranked.find((c) => c !== codes.station);
            if (fc) codes.fc = fc;
            if (!codes.station && ranked.length) codes.station = ranked[0];
            if (codes.station || codes.fc) {
                const str = JSON.stringify(codes);
                try { if (typeof GM_setValue === 'function') GM_setValue(CODES_KEY, str); } catch (e) {}
                try { localStorage.setItem(CODES_KEY, str); } catch (e) {}
            }
        } catch (e) {}
        return codes;
    }
    function stationCode() { return harvestCodes().station || ''; }
    function fcCode() { const c = harvestCodes(); return c.fc || c.station || ''; }
    function rodeoCode() { return savedCodes().rodeo || ''; }
    let rodeoAsked = false;
    function ensureRodeoCode() {
        if (rodeoCode() || rodeoAsked) return rodeoCode();
        rodeoAsked = true;
        const v = window.prompt('Rodeo site code (from your Rodeo link, after the domain):', '');
        if (v && /^[A-Za-z]{3}\d$/.test(v.trim())) {
            const codes = savedCodes(); codes.rodeo = v.trim().toUpperCase();
            const str = JSON.stringify(codes);
            try { if (typeof GM_setValue === 'function') GM_setValue(CODES_KEY, str); } catch (e) {}
            try { localStorage.setItem(CODES_KEY, str); } catch (e) {}
        }
        return rodeoCode();
    }

    // ---------- priorities: shared store, fed by the printed slips ----------
    function saveMap(store) {
        const s = JSON.stringify(store);
        try { if (typeof GM_setValue === 'function') GM_setValue(LS_KEY, s); } catch (e) {}
        try { localStorage.setItem(LS_KEY, s); } catch (e) {}
    }
    function loadMap() {
        try {
            if (typeof GM_getValue === 'function') {
                const v = GM_getValue(LS_KEY, null);
                if (v) return JSON.parse(v);
            }
        } catch (e) {}
        try {
            const v = localStorage.getItem(LS_KEY);
            if (v) return JSON.parse(v);
        } catch (e) {}
        return null;
    }
    const normWindow = (s) => clean(s).toUpperCase().split(' ')[0] || '';
    function normLength(s) {
        const m = (s || '').match(/[\d.]+/);
        if (!m) return '';
        const n = parseFloat(m[0]);
        return isNaN(n) ? '' : String(n);
    }
    const keyOf = (w, l, r) => normWindow(w) + '|' + normLength(l) + '|' + clean(r).toUpperCase();

    // Route Sheet slips: each slip (.route-slip, or one .rs-page) holds
    // labelled columns - a .rs-small-title label and its value in the same
    // .rs-column (.rs-large-data, except Route Code in .rs-small-data).
    // Stamps change only when a value changes, so "latest" stays honest.
    let metaSeq = 0;
    function captureSlips() {
        const store = loadMap() || { ts: 0, entries: {} };
        if (!store.entries) store.entries = {};
        if (!store.meta) store.meta = {};
        let changed = false;
        const stampBase = Date.now() * 1000 + (metaSeq++ % 500);
        const units = document.querySelectorAll('.route-slip');
        const list = units.length ? units : document.querySelectorAll('.rs-page');
        list.forEach((unit) => {
            const f = {};
            unit.querySelectorAll('.rs-small-title').forEach((titleEl) => {
                const label = clean(titleEl.textContent);
                const col = titleEl.closest('.rs-column') || titleEl.parentElement;
                const valEl = col ? col.querySelector('.rs-large-data, .rs-small-data') : null;
                const val = valEl ? clean(valEl.textContent) : '';
                if (!val) return;
                if (/window/i.test(label)) f.window = val;
                else if (/length/i.test(label)) f.length = val;
                else if (/priority/i.test(label)) f.priority = val;
                else if (/route code/i.test(label)) f.route = val;
            });
            if (f.route && f.priority) {
                const k = keyOf(f.window, f.length, f.route);
                if (store.entries[k] !== f.priority) { store.entries[k] = f.priority; changed = true; }
                if (store.meta[k] !== stampBase) { store.meta[k] = stampBase; changed = true; }
            }
        });
        if (changed) { store.ts = Date.now(); saveMap(store); }
        return Object.keys(store.entries).length;
    }

    // ---------- route priorities from the Route Sheet API ----------
    // The Route Sheet page renders its slips from get_recent_routes
    // (cookie session only, no signing), so the same call works in the
    // background: today's and tomorrow's routes, printed and not, every
    // five minutes while the board is open. Values land in the same
    // store with the same capture stamps as printed slips, so a slip
    // capture still wins whenever it is fresher.
    function torontoDate(offsetMs) {
        return new Date(Date.now() + offsetMs)
            .toLocaleDateString('en-CA', { timeZone: 'America/Toronto' });
    }
    function fetchPriorities() {
        if (typeof GM_xmlhttpRequest !== 'function') return;
        const stampBase = Date.now() * 1000 + (metaSeq++ % 500);
        // Applied in a fixed order: tomorrow wins over today (the night
        // shift crosses midnight, so the routes being worked are
        // tomorrow's), today fills in when tomorrow does not exist yet,
        // and printed wins over not-yet-printed within each date.
        const jobs = [
            [0, 'false'], [0, 'true'],
            [86400000, 'false'], [86400000, 'true'],
        ];
        const step = (i) => {
            if (i >= jobs.length) return;
            const date = torontoDate(jobs[i][0]);
            const printed = jobs[i][1];
            GM_xmlhttpRequest({
                method: 'GET',
                url: 'https://na.ssd-route-sheet-ui.gsf.a2z.com/api/get_recent_routes?route_code=&route_start_date=' + date +
                    '&station_code=' + stationCode() + '&printed=' + printed +
                    '&sort_by=dispatchByTime&sort_direction=ascending&page_size=50',
                onload: (resp) => {
                    try {
                        if (resp.status === 200) {
                            const routes = JSON.parse(resp.responseText);
                            if (Array.isArray(routes) && routes.length) {
                                const store = loadMap() || { ts: 0, entries: {} };
                                if (!store.entries) store.entries = {};
                                if (!store.meta) store.meta = {};
                                let changed = false;
                                routes.forEach((r) => {
                                    if (!r || !r.routeCode || !r.displayPriority) return;
                                    const pri = String(r.displayPriority).trim();
                                    if (!/^\d+$/.test(pri)) return;
                                    const win = r.promiseWindow ||
                                        String(r.stationCodeDateWindowBlockLengthKey || '').split('|')[2] || '';
                                    if (!win) return;
                                    const k = keyOf(win, r.displayBlockLength, r.routeCode);
                                    const value = pri.padStart(3, '0');
                                    if (store.entries[k] !== value) { store.entries[k] = value; changed = true; }
                                    if (store.meta[k] !== stampBase) { store.meta[k] = stampBase; changed = true; }
                                });
                                if (changed) { store.ts = Date.now(); saveMap(store); run(); }
                            }
                        }
                    } catch (e) {}
                    step(i + 1);
                },
                onerror: () => step(i + 1),
            });
        };
        step(0);
    }
    let priTimer = null;
    function ensurePriorityFetch() {
        if (priTimer) return;
        fetchPriorities();
        priTimer = setInterval(fetchPriorities, 5 * 60 * 1000);
    }

    // ---------- tooltips: route name + counts ----------
    function linesOf(el) {
        if (el.children && el.children.length) {
            const lines = Array.from(el.children).map((c) => clean(c.textContent)).filter(Boolean);
            if (lines.length) return lines;
        }
        return (el.innerText || el.textContent || '').split(/\n+/).map(clean).filter(Boolean);
    }
    // Line 1 carries the route name. Line 2 may carry progress as a
    // fraction (done/total): the item count is the TOTAL, after the slash.
    // Any further lines are ignored completely - never read or shown.
    function parse(tipEl) {
        const lines = linesOf(tipEl);
        if (!lines.length) return null;
        const route = (lines.join(' ').match(/\b[A-Z]{1,3}\d{1,3}\b/) || [])[0] || clean(lines[0]);
        if (!route) return null;
        let count = '', done = null, total = null;
        const second = lines[1] || '';
        const frac = second.match(/(\d+)\s*\/\s*(\d+)/) || (lines.join(' ').match(/(\d+)\s*\/\s*(\d+)/) || null);
        if (frac) { done = parseInt(frac[1], 10); total = parseInt(frac[2], 10); count = frac[2]; }
        else { const n = second.match(/\d+/); if (n) count = n[0]; }
        return { route, count, done, total };
    }

    // ---------- status colours, by hue of the square's own background ----------
    function hueOf(el) {
        try {
            const bg = getComputedStyle(el).backgroundColor || '';
            const m = bg.match(/rgba?\(([^)]+)\)/);
            if (!m) return null;
            const p = m[1].split(',').map((x) => parseFloat(x));
            if (p.length > 3 && p[3] === 0) return null;
            const r = p[0] / 255, g = p[1] / 255, b = p[2] / 255;
            const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
            if (d === 0) return null;
            const l = (max + min) / 2;
            const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
            let h;
            if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
            else if (max === g) h = ((b - r) / d + 2) * 60;
            else h = ((r - g) / d + 4) * 60;
            return { h, s, l };
        } catch (e) { return null; }
    }
    const isYellow = (el) => { const c = hueOf(el); return !!c && c.h >= 30 && c.h <= 70 && c.s >= 0.30 && c.l >= 0.3 && c.l <= 0.85; };
    const isStaged = (el) => { const c = hueOf(el); return !!c && c.h >= 175 && c.h <= 222 && c.s >= 0.35 && c.l >= 0.3 && c.l <= 0.82; };
    const isGone = (el) => { const c = hueOf(el); return !!c && c.h >= 66 && c.h <= 112 && c.s >= 0.4 && c.l >= 0.3 && c.l <= 0.75; };

    // Departed routes show no priority. For every other route the
    // FRESHEST capture wins: among the stored entries for the route's
    // window+route, only those stamped by the most recent sheet pass
    // compete, and inside that freshest set the exact window+length key
    // is preferred. (A board row's length can differ from the slip's -
    // e.g. AB2/AB3 sit in the board's 3HR row but their slips say
    // 2.5HR - so a stale exact key must never beat a fresh capture.)
    function priorityFor(box, route, square) {
        const store = loadMap();
        if (!store || !store.entries) return '';
        const tr = box.closest('tr');
        if (!tr) return '';
        if (square && isGone(square)) return '';
        const cells = Array.from(tr.querySelectorAll('th, td')).map((c) => c.textContent);
        if (!cells.length) return '';
        const R = clean(route).toUpperCase();
        const W = normWindow(cells[0]);
        if (!W) return '';
        const exactKeys = [];
        for (let i = 0; i + 1 < cells.length; i++) {
            if (normWindow(cells[i]) === W) exactKeys.push(keyOf(cells[i], cells[i + 1], route));
        }
        const meta = store.meta || {};
        const cand = Object.keys(store.entries).filter((k) => {
            const parts = k.split('|');
            return parts[2] === R && parts[0] === W;
        });
        if (!cand.length) return '';
        let bestTs = 0;
        cand.forEach((k) => { const t = meta[k] || 0; if (t > bestTs) bestTs = t; });
        const fresh = cand.filter((k) => (meta[k] || 0) === bestTs);
        for (let i = 0; i < exactKeys.length; i++) {
            if (fresh.indexOf(exactKeys[i]) !== -1) return store.entries[exactKeys[i]];
        }
        const values = new Set(fresh.map((k) => store.entries[k]));
        if (values.size === 1) return store.entries[fresh[0]];
        for (let i = 0; i < exactKeys.length; i++) {
            if (store.entries[exactKeys[i]]) return store.entries[exactKeys[i]];
        }
        return bestTs > 0 ? store.entries[fresh[0]] : '';
    }

    // ---------- chips: route name + (priority | count) on the square ----------
    function applyOne(box) {
        const tip = box.querySelector(':scope > .tooltip-text');
        if (!tip) return;
        const square = Array.from(box.children).find((c) => !c.classList.contains('tooltip-text'));
        if (!square) return;
        const info = parse(tip);
        if (!info) return;
        const pr = priorityFor(box, info.route, square);
        const raw = clean(tip.textContent) + '|P:' + pr;
        if (box.getAttribute(DONE) === '1' && box.getAttribute(RAW) === raw && square.querySelector(':scope > .tm-name')) return;
        box.setAttribute(DONE, '1');
        box.setAttribute(RAW, raw);

        // Expand the 16x16 square into a chip. Its background colour
        // (the status) is never touched.
        const set = (p, v) => square.style.setProperty(p, v, 'important');
        set('min-width', '36px'); set('max-width', 'none'); set('width', 'auto');
        set('min-height', '27px'); set('max-height', 'none'); set('height', 'auto');
        set('display', 'flex'); set('flex-direction', 'column');
        set('align-items', 'center'); set('justify-content', 'center');
        set('padding', '0px 3px'); set('box-sizing', 'border-box'); set('border-radius', '6px');

        let name = square.querySelector(':scope > .tm-name');
        if (!name) { name = document.createElement('span'); name.className = 'tm-name'; square.appendChild(name); }
        name.textContent = info.route;

        square.querySelectorAll(':scope > .tm-count, :scope > .tm-pillrow').forEach((el) => el.remove());
        if (isYellow(square)) {
            if (pr) {
                const row = document.createElement('span');
                row.className = 'tm-pillrow';
                const pill = document.createElement('span');
                pill.className = 'tm-pill';
                pill.textContent = pr;
                row.appendChild(pill);
                square.appendChild(row);
            }
        } else {
            const secondLine = pr && info.count ? pr + ' | ' + info.count : (pr || info.count);
            if (secondLine) {
                const cnt = document.createElement('span');
                cnt.className = 'tm-count';
                cnt.textContent = secondLine;
                square.appendChild(cnt);
            }
        }
    }

    // ---------- Held ----------
    function writeHeld(n) {
        if (!(n >= 0 && n <= 9999)) return;
        const str = JSON.stringify({ n, ts: Date.now() });
        try { if (typeof GM_setValue === 'function') GM_setValue(HELD_KEY, str); } catch (e) {}
        try { localStorage.setItem(HELD_KEY, str); } catch (e) {}
    }
    function readHeld() {
        let v = null;
        try { if (typeof GM_getValue === 'function') v = GM_getValue(HELD_KEY, null); } catch (e) {}
        if (!v) { try { v = localStorage.getItem(HELD_KEY); } catch (e) {} }
        if (!v) return null;
        try { const o = JSON.parse(v); return (typeof o.n === 'number') ? o : null; } catch (e) { return null; }
    }
    function heldCount() {
        const o = readHeld();
        if (!o || o.n > 9999) return null;
        if (Date.now() - (o.ts || 0) > 12 * 3600 * 1000) return null;
        return o.n;
    }
    function heldTs() { const o = readHeld(); return o ? (o.ts || 0) : 0; }

    // ---------- Manifested (same dwell data call as Held) ----------
    const MANIFESTED_KEY = 'irout.manifested.v1';
    function writeManifested(n) {
        if (!(n >= 0 && n <= 99999)) return;
        const str = JSON.stringify({ n, ts: Date.now() });
        try { if (typeof GM_setValue === 'function') GM_setValue(MANIFESTED_KEY, str); } catch (e) {}
        try { localStorage.setItem(MANIFESTED_KEY, str); } catch (e) {}
    }
    function manifestedCount() {
        let v = null;
        try { if (typeof GM_getValue === 'function') v = GM_getValue(MANIFESTED_KEY, null); } catch (e) {}
        if (!v) { try { v = localStorage.getItem(MANIFESTED_KEY); } catch (e) {} }
        if (!v) return null;
        try {
            const o = JSON.parse(v);
            if (typeof o.n !== 'number' || o.n > 99999) return null;
            if (Date.now() - (o.ts || 0) > 12 * 3600 * 1000) return null;
            return o.n;
        } catch (e) { return null; }
    }

    // ---------- Stowed (same pattern as Held, from the stow page) ----------
    const STOWED_KEY = 'irout.stowed.v1';
    function writeStowed(n) {
        if (!(n >= 0 && n <= 99999)) return;
        const str = JSON.stringify({ n, ts: Date.now() });
        try { if (typeof GM_setValue === 'function') GM_setValue(STOWED_KEY, str); } catch (e) {}
        try { localStorage.setItem(STOWED_KEY, str); } catch (e) {}
    }
    function readStowed() {
        let v = null;
        try { if (typeof GM_getValue === 'function') v = GM_getValue(STOWED_KEY, null); } catch (e) {}
        if (!v) { try { v = localStorage.getItem(STOWED_KEY); } catch (e) {} }
        if (!v) return null;
        try { const o = JSON.parse(v); return (typeof o.n === 'number') ? o : null; } catch (e) { return null; }
    }
    function stowedCount() {
        const o = readStowed();
        if (!o || o.n > 99999) return null;
        if (Date.now() - (o.ts || 0) > 12 * 3600 * 1000) return null;
        return o.n;
    }
    function stowedTs() { const o = readStowed(); return o ? (o.ts || 0) : 0; }

    // ---------- Inducted (same stow response: currentInductedCount) ----------
    const INDUCTED_KEY = 'irout.inducted.v1';
    function writeInducted(n) {
        if (!(n >= 0 && n <= 99999)) return;
        const str = JSON.stringify({ n, ts: Date.now() });
        try { if (typeof GM_setValue === 'function') GM_setValue(INDUCTED_KEY, str); } catch (e) {}
        try { localStorage.setItem(INDUCTED_KEY, str); } catch (e) {}
    }
    function readInducted() {
        let v = null;
        try { if (typeof GM_getValue === 'function') v = GM_getValue(INDUCTED_KEY, null); } catch (e) {}
        if (!v) { try { v = localStorage.getItem(INDUCTED_KEY); } catch (e) {} }
        if (!v) return null;
        try { const o = JSON.parse(v); return (typeof o.n === 'number') ? o : null; } catch (e) { return null; }
    }
    function inductedCount() {
        const o = readInducted();
        if (!o || o.n > 99999) return null;
        if (Date.now() - (o.ts || 0) > 12 * 3600 * 1000) return null;
        return o.n;
    }

    // ---------- Drivers (DSPS shift acceptance) ----------
    // Read from the DSPS page itself - the same place the roster
    // enhancer reads: one .table-title block per shift block, data rows
    // tr.even-row / tr.odd-row with the start time in cell 0 and
    // Required / Pending / Accepted in cells 2 / 3 / 4. Blocks group
    // into the five windows by title, or by start time when the title
    // names none (the SSD helper's wave ranges). While the DSPS tab
    // stays open the scan repeats, so the board's box follows by itself.
    const DRV_KEY = 'irout.drivers.v1';
    const DRV_WINDOWS = ['Breakfast', 'Brunch', 'Lunch', 'Dinner', 'Bedtime'];
    function writeDrv(o) {
        try { if (typeof GM_setValue === 'function') GM_setValue(DRV_KEY, JSON.stringify(o)); } catch (e) {}
        try { localStorage.setItem(DRV_KEY, JSON.stringify(o)); } catch (e) {}
    }
    function drvData() {
        let v = null;
        try { if (typeof GM_getValue === 'function') v = GM_getValue(DRV_KEY, null); } catch (e) {}
        if (!v) { try { v = localStorage.getItem(DRV_KEY); } catch (e) {} }
        if (!v) return null;
        try {
            const o = JSON.parse(v);
            if (!o || !o.windows || Date.now() - (o.ts || 0) > 12 * 3600 * 1000) return null;
            return o.windows;
        } catch (e) { return null; }
    }
    function parseTimeText(txt) {
        const m = /(\d{1,2}):(\d{2})\s*([aApP])/.exec(txt || '');
        if (!m) return null;
        let h = parseInt(m[1], 10) % 12;
        if (m[3].toLowerCase() === 'p') h += 12;
        return { mins: h * 60 + parseInt(m[2], 10), label: parseInt(m[1], 10) + ':' + m[2] + ' ' + (m[3].toLowerCase() === 'p' ? 'PM' : 'AM') };
    }
    function windowForMinutes(mins) {
        if (mins >= 180 && mins <= 300) return 'Breakfast';
        if (mins >= 315 && mins <= 480) return 'Brunch';
        if (mins >= 495 && mins <= 720) return 'Lunch';
        if (mins >= 735 && mins <= 915) return 'Dinner';
        if (mins >= 930 && mins <= 1320) return 'Bedtime';
        return null;
    }
    function scanDsps() {
        harvestSaid();
        const titles = document.querySelectorAll('.table-title');
        if (!titles.length) return;
        const wins = {};
        titles.forEach((t) => {
            const table = t.closest('table');
            if (!table) return;
            const titleTxt = (t.textContent || '').toLowerCase();
            let win = null;
            DRV_WINDOWS.forEach((w) => { if (titleTxt.indexOf(w.toLowerCase()) !== -1) win = w; });
            table.querySelectorAll('tr.even-row, tr.odd-row').forEach((row) => {
                const tds = row.querySelectorAll('td');
                if (tds.length < 5) return;
                const parsed = parseTimeText(tds[0].textContent);
                if (!parsed) return;
                const wname = win || windowForMinutes(parsed.mins);
                if (!wname) return;
                const r = parseInt(tds[2].textContent, 10) || 0;
                const pe = parseInt(tds[3].textContent, 10) || 0;
                const ac = parseInt(tds[4].textContent, 10) || 0;
                const W = wins[wname] || (wins[wname] = { req: 0, acc: 0, pen: 0, times: {} });
                W.req += r; W.acc += ac; W.pen += pe;
                const T = W.times[parsed.label] || (W.times[parsed.label] = { label: parsed.label, mins: parsed.mins, req: 0, acc: 0, pen: 0 });
                T.req += r; T.acc += ac; T.pen += pe;
            });
        });
        const out = {};
        Object.keys(wins).forEach((w) => {
            const W = wins[w];
            out[w] = { req: W.req, acc: W.acc, pen: W.pen, times: Object.keys(W.times).map((k) => W.times[k]).sort((x, y) => x.mins - y.mins) };
        });
        if (Object.keys(out).length) writeDrv({ ts: Date.now(), windows: out });
    }
    (function bootDsps() {
        if ((document.URL || '').indexOf('scheduling/dsps') === -1) return;
        const kick = () => { try { scanDsps(); } catch (e) {} };
        setTimeout(kick, 1200);
        setInterval(kick, 15000);
        let deb = null;
        try {
            new MutationObserver(() => { clearTimeout(deb); deb = setTimeout(kick, 600); })
                .observe(document.documentElement, { childList: true, subtree: true });
        } catch (e) {}
    })();

    // ---------- roster: driver names, block lengths, statuses ----------
    // Read from the rosterview page itself: each driver row carries
    // Knockout-bound cells (DAName, availability, startTime, endTime).
    // A hidden frame reloads it in the background while the board is
    // open; opening rosterview directly refreshes it too. Drivers are
    // grouped by start time (minutes) for the Drivers box third level.
    const ROSTER_KEY = 'irout.roster.v1';
    const SAID_KEY = 'irout.said.v1';
    function harvestSaid() {
        const m = /[?&]serviceAreaId=([^&]+)/.exec(document.URL || '');
        if (m) { try { GM_setValue(SAID_KEY, decodeURIComponent(m[1])); } catch (e) {} }
    }
    function rosterData() {
        let v = null;
        try { if (typeof GM_getValue === 'function') v = GM_getValue(ROSTER_KEY, null); } catch (e) {}
        if (!v) { try { v = localStorage.getItem(ROSTER_KEY); } catch (e) {} }
        if (!v) return null;
        try {
            const o = JSON.parse(v);
            if (!o || !o.byStart || Date.now() - (o.ts || 0) > 12 * 3600 * 1000) return null;
            return o;
        } catch (e) { return null; }
    }
    function classifyStatus(text) {
        const t = text || '';
        if (/absent|no.?show|cancelled|canceled/i.test(t)) return { k: 'abs', label: 'NO SHOW' };
        if (/not.?arrived|pending|not.?confirmed/i.test(t)) return { k: 'pend', label: 'PENDING' };
        if (/dispatched|en.?route|out.?for.?delivery|started|on.?road|driving|\bactive\b/i.test(t)) return { k: 'drive', label: 'DRIVING' };
        if (/returned|complete|finished|done/i.test(t)) return { k: 'done', label: 'RETURNED' };
        if (/checked.?in|\barrived\b|present|on.?site|logged.?in/i.test(t)) return { k: 'in', label: 'CHECKED IN' };
        const raw = clean(t).toUpperCase().slice(0, 12);
        return raw ? { k: 'other', label: raw } : null;
    }
    function parseRosterDoc(doc) {
        const nameCells = doc.querySelectorAll('td[data-bind*="text: DAName"]');
        if (!nameCells.length) return false;
        const cell = (row, field) => {
            const td = row.querySelector('td[data-bind*="text: ' + field + '"]');
            return td ? clean(td.textContent) : '';
        };
        const byStart = {};
        nameCells.forEach((nameTd) => {
            const row = nameTd.closest('tr');
            if (!row) return;
            let name = '';
            const nameClone = nameTd.cloneNode(true);
            nameClone.querySelectorAll('.reh-badge, .reh-lic').forEach((el) => el.remove());
            name = clean(nameClone.textContent)
                .replace(/\s*(not arrived|not confirmed|checked in|no show|driving|pending|absent|returned|en route|dispatched)\s*$/i, '')
                .trim();
            const avail = cell(row, 'availability');
            const start = parseTimeText(cell(row, 'startTime'));
            const end = parseTimeText(cell(row, 'endTime'));
            if (!name || !avail || !start) return;
            const st = classifyStatus(avail);
            if (!st) return;
            let block = '';
            if (end) {
                let diff = end.mins - start.mins;
                if (diff <= 0) diff += 1440;
                block = String(Math.round(diff / 30) / 2).replace(/\.0$/, '') + 'h';
            }
            (byStart[start.mins] || (byStart[start.mins] = [])).push({ n: name, b: block, s: st.k, l: st.label });
        });
        if (!Object.keys(byStart).length) return false;
        Object.keys(byStart).forEach((k) => byStart[k].sort((a, b) => a.n.localeCompare(b.n)));
        const str = JSON.stringify({ ts: Date.now(), byStart });
        try { if (typeof GM_setValue === 'function') GM_setValue(ROSTER_KEY, str); } catch (e) {}
        try { localStorage.setItem(ROSTER_KEY, str); } catch (e) {}
        return true;
    }
    (function bootRoster() {
        if ((document.URL || '').indexOf('capacity/rosterview') === -1) return;
        harvestSaid();
        const kick = () => { try { parseRosterDoc(document); } catch (e) {} };
        setTimeout(kick, 1500);
        setInterval(kick, 15000);
    })();
    let rosterTimer = null;
    function ensureRosterFetch() {
        if (rosterTimer) return;
        const load = () => {
            let said = null;
            try { if (typeof GM_getValue === 'function') said = GM_getValue(SAID_KEY, null); } catch (e) {}
            if (!said || !document.body) return;
            // Night shift crosses midnight: from 18:00 the roster that
            // matters is tomorrow's.
            const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Toronto' }));
            if (d.getHours() >= 18) d.setDate(d.getDate() + 1);
            const date = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
            let frame = document.getElementById('irout-roster-frame');
            if (!frame) {
                frame = document.createElement('iframe');
                frame.id = 'irout-roster-frame';
                frame.style.display = 'none';
                document.body.appendChild(frame);
            }
            frame.onload = () => setTimeout(() => {
                try { if (parseRosterDoc(frame.contentDocument)) run(); } catch (e) {}
            }, 3000);
            frame.src = 'https://logistics.amazon.com/internal/capacity/rosterview?serviceAreaId=' +
                encodeURIComponent(said) + '&date=' + date;
        };
        load();
        rosterTimer = setInterval(load, 60000);
    }

    // ---------- Problem Solve ----------
    // The problem-solve page answers getExceptionShipments in paginated
    // per-category chunks, once for targetStatus OPEN (to be fixed) and
    // once for RESOLVED (fixed since morning). Shipments are stored by
    // their distinct ids per category, so chunks and repeat passes add
    // up exactly (verified against the page: OPEN 1, RESOLVED 98). A
    // fresh page load carries a fresh token and restarts the snapshot.
    const PS_KEY = 'irout.problemsolve.v1';
    function writePs(st) {
        try { if (typeof GM_setValue === 'function') GM_setValue(PS_KEY, JSON.stringify(st)); } catch (e) {}
        try { localStorage.setItem(PS_KEY, JSON.stringify(st)); } catch (e) {}
    }
    function readPs() {
        let v = null;
        try { if (typeof GM_getValue === 'function') v = GM_getValue(PS_KEY, null); } catch (e) {}
        if (!v) { try { v = localStorage.getItem(PS_KEY); } catch (e) {} }
        if (!v) return null;
        try { const o = JSON.parse(v); return (o && o.cats) ? o : null; } catch (e) { return null; }
    }
    function mergePs(msg) {
        if (msg.status !== 'OPEN' && msg.status !== 'RESOLVED') return;
        let st = readPs();
        if (!st || st.token !== msg.token) st = { token: msg.token, cats: {}, ts: 0 };
        const key = msg.status === 'OPEN' ? 'o' : 'f';
        (msg.pairs || []).forEach((pr) => {
            const cat = pr[0], id = pr[1];
            if (!cat || !id) return;
            if (!st.cats[cat]) st.cats[cat] = { o: [], f: [] };
            const arr = st.cats[cat][key];
            if (arr.indexOf(id) === -1) arr.push(id);
        });
        st.ts = Date.now();
        writePs(st);
    }
    function psTs() { const o = readPs(); return o ? (o.ts || 0) : 0; }
    const prettyCat = (c) => c.toLowerCase().split('_').map((w) => w ? w[0].toUpperCase() + w.slice(1) : w).join(' ');
    function psData() {
        const st = readPs();
        if (!st || Date.now() - (st.ts || 0) > 12 * 3600 * 1000) return null;
        const rows = [];
        let toFix = 0, fixed = 0;
        Object.keys(st.cats).forEach((cat) => {
            const o = st.cats[cat].o.length, f = st.cats[cat].f.length;
            toFix += o; fixed += f;
            if (o > 0 || f > 0) rows.push({ name: prettyCat(cat), o, f });
        });
        rows.sort((a, b) => (b.o - a.o) || (b.f - a.f));
        return { rows, toFix, fixed };
    }

    // The dwell board link (its address names Held + CPT, its text is the
    // count) - captured wherever it appears.
    function captureHeld() {
        const a = Array.from(document.querySelectorAll('a')).find((x) => {
            const href = x.getAttribute('href') || '';
            if (href.indexOf('packageStatuses') === -1 || href.indexOf('Held') === -1 || href.indexOf('CPT') === -1) return false;
            return /^\s*\d+\s*$/.test(x.textContent || '');
        });
        if (!a) return;
        const m = (a.textContent || '').match(/\d+/);
        if (m) writeHeld(parseInt(m[0], 10));
    }

    // ---------- passive listener: the dwell page's own data call ----------
    // The gateway's calls are signed by the app, so the script makes no
    // requests of its own. A hook inside the page only LISTENS: when the
    // dwell page's data call (processName oculus, getDwellingPackageData)
    // is answered, the metricResult row whose status is exactly "Held"
    // carries the count under its CYCLE_1 column.
    window.addEventListener('message', (e) => {
        const d = e.data;
        if (!d || d.k !== 'tm-hook-2') return;
        if (typeof d.heldApi === 'number') writeHeld(d.heldApi);
        if (typeof d.manifestedApi === 'number') writeManifested(d.manifestedApi);
        if (typeof d.stowedApi === 'number') writeStowed(d.stowedApi);
        if (typeof d.inductedApi === 'number') writeInducted(d.inductedApi);
        if (d.ps && d.ps.pairs) mergePs(d.ps);
    });
    (function injectHook() {
        try {
            const host = (document.URL || '').replace(/^https?:\/\//, '').split('/')[0];
            if (!/(amazon\.com|last-mile\.amazon\.dev|a2z\.com)$/.test(host)) return;
            const src = [
                '(function(){',
                'if (window.__tmHook2) return; window.__tmHook2 = 1;',
                'var PGTOKEN = "pg" + Math.random().toString(36).slice(2, 9);',
                'function report(body, text){',
                '  try {',
                '    if (!text || !body) return;',
                '    if (body.indexOf("svs/packages/metrics") !== -1) {',
                '      var sj = JSON.parse(text), sv = sj && sj.aggregatePackageMetrics && sj.aggregatePackageMetrics.stowedCount;',
                '      if (typeof sv === "number" && isFinite(sv)) window.postMessage({ k: "tm-hook-2", stowedApi: Math.round(sv) }, "*");',
                '      var iv = sj && sj.aggregatePackageMetrics && sj.aggregatePackageMetrics.currentInductedCount;',
                '      if (typeof iv === "number" && isFinite(iv)) window.postMessage({ k: "tm-hook-2", inductedApi: Math.round(iv) }, "*");',
                '      return;',
                '    }',
                '    if (body.indexOf("getExceptionShipments") !== -1) {',
                '      var tm = body.match(/"targetStatus"\\s*:\\s*"(\\w+)"/);',
                '      var ej = JSON.parse(text), ships = (ej && ej.exceptionShipments) || [], pairs = [];',
                '      for (var si = 0; si < ships.length; si++) { var sh = ships[si] || {}; if (sh.category && sh.scannableId) pairs.push([sh.category, sh.scannableId]); }',
                '      if (pairs.length) window.postMessage({ k: "tm-hook-2", ps: { token: PGTOKEN, status: tm ? tm[1] : "", pairs: pairs } }, "*");',
                '      return;',
                '    }',
                '    if (body.indexOf("getDwellingPackageData") === -1) return;',
                '    var oj = JSON.parse(text), rows = (oj && oj.metricResult) || [], hv = null, mv = null;',
                '    for (var ri = 0; ri < rows.length; ri++) {',
                '      var cm = rows[ri].columnToViewDataMap || {};',
                '      if (rows[ri].packageStatus === "Held") {',
                '        var sum = 0, found = false;',
                '        for (var ck in cm) { if (ck.indexOf("CYCLE_1") === 0) { var vv = parseInt(cm[ck] && cm[ck].value, 10); if (!isNaN(vv)) { sum += vv; found = true; } } }',
                '        if (found) hv = sum;',
                '      } else if (rows[ri].packageStatus === "Manifested") {',
                '        var msum = 0, mfound = false;',
                '        for (var mk in cm) { var mv2 = parseInt(cm[mk] && cm[mk].value, 10); if (!isNaN(mv2)) { msum += mv2; mfound = true; } }',
                '        if (mfound) mv = msum;',
                '      }',
                '    }',
                '    if (hv !== null) window.postMessage({ k: "tm-hook-2", heldApi: hv }, "*");',
                '    if (mv !== null) window.postMessage({ k: "tm-hook-2", manifestedApi: mv }, "*");',
                '  } catch(e){}',
                '}',
                'var of = window.fetch;',
                'if (of) window.fetch = function(input, init){',
                '  var body = "";',
                '  try { body = (init && typeof init.body === "string") ? init.body : ""; } catch(e){}',
                '  var p = of.apply(this, arguments);',
                '  try {',
                '    p.then(function(r){ try { r.clone().text().then(function(t){ report(body, t); }, function(){}); } catch(e){} }, function(){});',
                '  } catch(e){}',
                '  return p;',
                '};',
                'var oo = XMLHttpRequest.prototype.open, os = XMLHttpRequest.prototype.send;',
                'XMLHttpRequest.prototype.open = function(m, u){ try { this.__tmUrl = u; } catch(e){} return oo.apply(this, arguments); };',
                'XMLHttpRequest.prototype.send = function(b){',
                '  var self = this, body = (typeof b === "string") ? b : "";',
                '  try { this.addEventListener("load", function(){',
                '    try {',
                '      var t = "";',
                '      if (self.responseType === "" || self.responseType === "text") t = self.responseText || "";',
                '      else if (self.responseType === "json" && self.response) t = JSON.stringify(self.response);',
                '      report(body, t);',
                '    } catch(e){}',
                '  }); } catch(e){}',
                '  return os.apply(this, arguments);',
                '};',
                '})();'
            ].join('\n');
            const el = document.createElement('script');
            el.textContent = src;
            (document.documentElement || document).appendChild(el);
            el.remove();
        } catch (e) {}
    })();

    // ---------- stats panel ----------
    function findStatsRow() {
        const leaves = Array.from(document.querySelectorAll('div, span, td, th, p'));
        const total = leaves.find((e) => e.children.length === 0 && clean(e.textContent) === 'Total Routes');
        if (!total) return null;
        let node = total;
        for (let i = 0; i < 6 && node; i++) {
            node = node.parentElement;
            if (!node) break;
            const t = node.textContent || '';
            if (t.indexOf('At Risk') !== -1 && t.indexOf('Staged') !== -1 && node.querySelectorAll(':scope > *').length >= 3) return node;
        }
        return null;
    }
    function collectStats() {
        let stagedItems = 0, goneItems = 0;
        const freq = {};
        document.querySelectorAll('.html-tooltip').forEach((box) => {
            const tip = box.querySelector(':scope > .tooltip-text');
            if (!tip) return;
            const square = Array.from(box.children).find((c) => !c.classList.contains('tooltip-text'));
            if (!square) return;
            const info = parse(tip);
            if (!info) return;
            const items = info.total !== null ? info.total : (parseInt(info.count, 10) || 0);
            if (isStaged(square)) {
                stagedItems += items;
                const pr = priorityFor(box, info.route, square);
                if (pr) freq[pr] = (freq[pr] || 0) + 1;
            }
            else if (isGone(square)) goneItems += items;
        });
        return { stagedItems, goneItems, freq, held: heldCount(), stowed: stowedCount(), inducted: inductedCount(), manifested: manifestedCount() };
    }
    // ---------- pick status: Rodeo ExSD + picking console ----------
    // Total and To-be-pick counts come straight from Rodeo's ExSD page
    // (server-rendered tables TotalTable / PickingNotYetPickedTable, rows
    // PPSingleFloorSSD and PPSingleOPSSD, one cell per CPT bucket); the
    // active-picker count comes from the picking console's inScanner API.
    // Fetched in the background with the browser's own session cookies,
    // once a minute while the board is open, cached like the other boxes.
    const PICK_KEY = 'irout.pick.v2';
    const PICK_PATHS = { floor: 'PPSingleFloorSSD', op: 'PPSingleOPSSD', wrap: 'PPSingleWrap' };
    const rodeoUrl = () => 'https://rodeo-iad.amazon.com/' + (rodeoCode() || stationCode()) + '/ExSD?yAxis=PROCESS_PATH&zAxis=WORK_POOL&shipmentTypes=ALL&exSDRange.quickRange=PLUS_MINUS_1_DAY&exSDRange.dailyStart=07%3A00&exSDRange.dailyEnd=19%3A00&giftOption=ALL&fulfillmentServiceClass=ALL&fracs=NON_FRACS&isEulerExSDMiss=ALL&isEulerPromiseMiss=ALL&isEulerUpgraded=ALL&isReactiveTransfer=ALL&workPool=PredictedCharge&workPool=PlannedShipment&_workPool=on&workPool=ReadyToPick&workPool=ReadyToPickHardCapped&workPool=ReadyToPickUnconstrained&workPool=PickingNotYetPicked&workPool=PickingNotYetPickedPrioritized&workPool=PickingNotYetPickedNotPrioritized&workPool=PickingNotYetPickedHardCapped&workPool=CrossdockNotYetPicked&_workPool=on&workPool=PickingPicked&workPool=PickingPickedInProgress&workPool=PickingPickedInTransit&workPool=PickingPickedRouting&workPool=PickingPickedAtDestination&workPool=Inducted&workPool=RebinBuffered&workPool=Sorted&workPool=GiftWrap&workPool=Packing&workPool=Scanned&workPool=ProblemSolving&workPool=ProcessPartial&workPool=SoftwareException&workPool=Crossdock&workPool=PreSort&workPool=TransshipSorted&workPool=Palletized&_workPool=on&_workPool=on&processPath=&minPickPriority=MIN_PRIORITY&shipMethod=&shipOption=&sortCode=&fnSku=';
    // The page Komeil wants the Rodeo title click to open: the same ExSD
    // view, minus the exceptionProcessPath parameter.
    const rodeoPageUrl = () => rodeoUrl();
    let pickState = null;
    function writePick() {
        if (!pickState) return;
        pickState.ts = Date.now();
        try { if (typeof GM_setValue === 'function') GM_setValue(PICK_KEY, JSON.stringify(pickState)); } catch (e) {}
        try { localStorage.setItem(PICK_KEY, JSON.stringify(pickState)); } catch (e) {}
    }
    function pickData() {
        if (pickState) {
            if (Date.now() - (pickState.rodeoTs || 0) > 5 * 60 * 1000) {
                const stale = Object.assign({}, pickState);
                delete stale.total; delete stale.toPick;
                return stale;
            }
            return pickState;
        }
        let v = null;
        try { if (typeof GM_getValue === 'function') v = GM_getValue(PICK_KEY, null); } catch (e) {}
        if (!v) { try { v = localStorage.getItem(PICK_KEY); } catch (e) {} }
        if (!v) return null;
        try {
            const o = JSON.parse(v);
            if (!o || Date.now() - (o.ts || 0) > 5 * 60 * 1000) return null;
            pickState = o;
            return o;
        } catch (e) { return null; }
    }
    function slicePickTable(html, tableId) {
        const marker = '<table id="' + tableId + '"';
        const start = html.indexOf(marker);
        if (start === -1) return null;
        const end = html.indexOf('</table>', start);
        if (end === -1) return null;
        return html.slice(start, end + 8);
    }
    // Rodeo drill-down links name one process path; WorkPool in the same
    // link is a comma list, so ProcessPath takes the same form to show
    // Floor + OP + Wrap together.
    function allPaths(href) {
        if (!href) return href;
        return href.replace(/([?&]ProcessPath=)[^&]*/,
            '$1PPSingleFloorSSD%2cPPSingleOPSSD%2cPPSingleWrap');
    }
    function absHref(href) {
        if (!href) return null;
        const h = href.replace(/&amp;/g, '&');
        return h.charAt(0) === '/' ? 'https://rodeo-iad.amazon.com' + h : h;
    }
    function parsePickTable(tableHtml) {
        if (!tableHtml) return null;
        const out = { data: {}, links: {}, subtotals: {} };
        Object.keys(PICK_PATHS).forEach((key) => {
            const path = PICK_PATHS[key];
            const thRe = new RegExp('<th[^>]*class="row-label[^"]*"[^>]*>\\s*' + path + '\\s*</th>', 'i');
            const m = thRe.exec(tableHtml);
            if (!m) return;
            const rowStart = tableHtml.lastIndexOf('<tr', m.index);
            const rowEnd = tableHtml.indexOf('</tr>', m.index);
            if (rowStart === -1 || rowEnd === -1) return;
            const rowHtml = tableHtml.slice(rowStart, rowEnd + 5);
            const times = {};
            const links = {};
            const linkEnds = {};
            const tdRe = /<td[^>]*class="([^"]*)"[^>]*>([\s\S]*?)<\/td>/g;
            let c;
            while ((c = tdRe.exec(rowHtml)) !== null) {
                const cls = c[1].trim();
                const a = /<a[^>]*href="([^"]*)"[^>]*>(\d+)<\/a>/.exec(c[2]);
                if (cls.indexOf('subtotal') !== -1) {
                    if (a && !out.subtotals[key]) out.subtotals[key] = absHref(a[1]);
                    continue;
                }
                if (cls.indexOf('outside-range') !== -1) continue;
                if (!a) continue;
                const value = parseInt(a[2], 10) || 0;
                if (!value) continue;
                const end = /RangeEndMillis=(\d+)/.exec(a[1]);
                if (!end) continue;
                const endMs = parseInt(end[1], 10);
                if (endMs <= Date.now()) continue;
                const label = new Date(endMs - 1)
                    .toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Toronto' });
                if (times[label] !== undefined && linkEnds[label] <= endMs) continue;
                times[label] = value;
                linkEnds[label] = endMs;
                links[label] = absHref(a[1]);
            }
            out.data[key] = times;
            out.links[key] = links;
        });
        // Wrap runs on its own schedule with many more CPT buckets; only
        // the SSD CPTs (the ones OP has) belong in this box.
        if (out.data.op && out.data.wrap) {
            Object.keys(out.data.wrap).forEach((t) => {
                if (!Object.prototype.hasOwnProperty.call(out.data.op, t)) {
                    delete out.data.wrap[t];
                    if (out.links.wrap) delete out.links.wrap[t];
                }
            });
        }
        return Object.keys(out.data).length ? out : null;
    }
    function fetchPick() {
        if (typeof GM_xmlhttpRequest !== 'function') return;
        if (!rodeoCode()) {
            fetch('https://logistics.amazon.com/flex/api/getOpRegions', { credentials: 'include', headers: { 'x-requested-with': 'XMLHttpRequest' } })
                .then((r) => r.json())
                .then((regions) => {
                    let said = null;
                    try { if (typeof GM_getValue === 'function') said = GM_getValue('irout.said.v1', null); } catch (e) {}
                    const areas = [];
                    (regions || []).forEach((rg) => (rg.basicServiceAreas || []).forEach((a) => areas.push(a)));
                    const mine = areas.find((a) => said && a.serviceAreaID === said) ||
                        areas.find((a) => a.defaultStationCode && a.defaultStationCode === stationCode());
                    const m = mine && /\(([A-Z]{3}\d)\/([A-Z]{3}\d)\)/.exec(mine.serviceAreaName || '');
                    if (m) {
                        const codes = savedCodes(); codes.rodeo = m[2];
                        const str = JSON.stringify(codes);
                        try { if (typeof GM_setValue === 'function') GM_setValue(CODES_KEY, str); } catch (e) {}
                        try { localStorage.setItem(CODES_KEY, str); } catch (e) {}
                    } else ensureRodeoCode();
                    if (rodeoCode()) fetchPick();
                })
                .catch(() => { ensureRodeoCode(); });
            return;
        }
        GM_xmlhttpRequest({
            method: 'GET',
            url: rodeoUrl(),
            onload: (resp) => {
                try {
                    if (resp.status !== 200) { if (!pickState) pickState = {}; pickState.rodeoErr = 'HTTP ' + resp.status; renderPanel(); return; }
                    const total = parsePickTable(slicePickTable(resp.responseText, 'TotalTable'));
                    const toPick = parsePickTable(slicePickTable(resp.responseText, 'PickingNotYetPickedTable'));
                    if (!total && !toPick) { if (!pickState) pickState = {}; pickState.rodeoErr = 'Empty: ' + (((resp.responseText || '').match(/<title[^>]*>([^<]*)<\/title>/i) || [])[1] || 'no title').trim().slice(0, 60); renderPanel(); return; }
                    if (!pickState) pickState = pickData() || {};
                    if (total) pickState.total = total.data;
                    if (toPick) pickState.toPick = toPick.data;
                    const pickLink = (parsed) => parsed && (parsed.subtotals.op || parsed.subtotals.floor || parsed.subtotals.wrap || null);
                    const cptLinks = {};
                    if (total) {
                        ['wrap', 'floor', 'op'].forEach((path) => {
                            Object.keys(total.links[path] || {}).forEach((t) => { cptLinks[t] = total.links[path][t]; });
                        });
                    }
                    pickState.links = {
                        left: pickLink(toPick) || (pickState.links && pickState.links.left) || null,
                        total: pickLink(total) || (pickState.links && pickState.links.total) || null,
                        cpt: Object.keys(cptLinks).length ? cptLinks : ((pickState.links && pickState.links.cpt) || {}),
                    };
                    pickState.rodeoTs = Date.now(); delete pickState.rodeoErr;
                    writePick();
                    renderPanel();
                } catch (e) {}
            },
            onerror: () => { if (!pickState) pickState = {}; pickState.rodeoErr = 'Connection error'; renderPanel(); },
        });
        GM_xmlhttpRequest({
            method: 'GET',
            url: 'https://picking-console.na.picking.aft.a2z.com/api/fcs/' + fcCode() + '/process-paths/inScanner',
            onload: (resp) => {
                try {
                    if (resp.status !== 200) return;
                    const data = JSON.parse(resp.responseText);
                    const list = (data && data.inScannerPickList) || [];
                    const seen = {};
                    list.forEach((item) => {
                        if (item.processPath === PICK_PATHS.op && item.pickerLogin) seen[item.pickerLogin] = true;
                    });
                    if (!pickState) pickState = pickData() || {};
                    pickState.pickers = Object.keys(seen).sort();
                    pickState.active = pickState.pickers.length;
                    writePick();
                    renderPanel();
                } catch (e) {}
            },
            onerror: () => {},
        });
    }
    let pickTimer = null;
    function ensurePickFetch() {
        if (pickTimer) return;
        fetchPick();
        pickTimer = setInterval(fetchPick, 60000);
    }
    function pickBoxHtml(pk) {
        const split = (left, total) =>
            '<span class="tm-splitpill' + (total === 0 ? ' tm-split-zero' : '') + '">' +
            '<span class="tm-split-cream">' + left + '</span>' +
            '<span class="tm-split-black">' + total + '</span></span>';
        const pickers = (pk && pk.pickers) || [];
        const tip = pickers.length ? pickers.join('\n') : 'No active pickers';
        const head = '<div class="tm-pickhead">' +
            '<span class="tm-drvtitle">Rodeo</span>' +
            '<span class="tm-splitpill" title="' + tip.replace(/"/g, '') + '">' +
                '<span class="tm-split-grey">#picker</span>' +
                '<span class="tm-split-red">' + (pk && pk.active !== null && pk.active !== undefined ? pk.active : '-') + '</span></span>' +
            '<span class="tm-picklegend"><span class="tm-splitpill tm-legendpill">' +
                '<span class="tm-split-cream tm-clickable" data-pick-link="left" title="Remaining items">Left</span>' +
                '<span class="tm-split-black tm-clickable" data-pick-link="total" title="All items">Total</span></span></span>' +
            '</div>';
        let body;
        if (!pk || (!pk.total && !pk.toPick)) {
            body = '<div class="tm-pickhint">' + ((pk && pk.rodeoErr) ? 'Rodeo: ' + pk.rodeoErr : 'Loading pick data...') + '</div>';
        } else {
            const labels = {};
            [pk.total, pk.toPick].forEach((data) => {
                if (!data) return;
                Object.keys(data).forEach((path) => Object.keys(data[path] || {}).forEach((t) => { labels[t] = true; }));
            });
            const times = Object.keys(labels).sort();
            const cell = (path, t) => {
                const total = (pk.total && pk.total[path] && pk.total[path][t]) || 0;
                const left = (pk.toPick && pk.toPick[path] && pk.toPick[path][t]) || 0;
                return '<td>' + split(left, total) + '</td>';
            };
            body = times.length
                ? '<table class="tm-picktable"><tr><th>CPT</th><th>Floor</th><th>OP</th><th>Wrap</th></tr>' +
                    times.map((t) => {
                        const hasLink = pk.links && pk.links.cpt && pk.links.cpt[t];
                        return '<tr><td class="tm-cpt' + (hasLink ? ' tm-clickable' : '') + '"' +
                            (hasLink ? ' data-pick-cpt="' + t + '" title="Open ' + t + ' items"' : '') + '>' + t + '</td>' +
                            cell('floor', t) + cell('op', t) + cell('wrap', t) + '</tr>';
                    }).join('') + '</table>'
                : '<div class="tm-pickhint">No pick items</div>';
        }
        return '<div class="tm-box tm-pickbox">' + head + body + '</div>';
    }

    function renderPanel() {
        if (!document.querySelector('.html-tooltip')) return;
        const row = findStatsRow();
        if (!row) return;
        let panel = document.getElementById(PANEL_ID);
        if (!panel) {
            panel = document.createElement('div');
            panel.id = PANEL_ID;
            row.appendChild(panel);
        } else if (panel.parentElement !== row || row.lastElementChild !== panel) row.appendChild(panel);
        ensurePickFetch();
        ensurePriorityFetch();
        ensureWeather();
        ensureStatBox(row);
        ensureRosterFetch();

        const st = collectStats();
        const keys = Object.keys(st.freq).sort((a, b) => (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0));
        const ps = psData();
        const drv = drvData();
        const roster = rosterData();
        const drvSig = (drv ? JSON.stringify(drv) : 'nodrv') + '@' + (drvView || '') + '@' +
            (drvTime ? drvTime.mins : '') + '@' + (roster ? roster.ts : 0);
        const pk = pickData();
        const pickSig = pk ? JSON.stringify(pk) : 'nopick';
        const psSig = ps ? ps.rows.map((r) => r.name + r.o + ':' + r.f).join(',') + '=' + ps.toFix + ':' + ps.fixed : '-';
        const sig = (wxState ? wxState.ts : 0) + '|' + ['Total Routes','Departed','Staged','At Risk','In Progress','Stowed','Assigned'].map((l) => statValue(l)).join(',') + '|' + st.stagedItems + '/' + st.goneItems + '/' + st.inducted + '/' + st.held + '/' + st.stowed + '/' + st.manifested + '/' + keys.map((k) => k + 'x' + st.freq[k]).join(',') + '|' + psSig + '|' + drvSig + '|' + pickSig;
        if (panel.getAttribute('data-tm-sig') === sig) return;
        panel.setAttribute('data-tm-sig', sig);

        const priBody = keys.length
            ? '<div class="tm-pricols">' + keys.map((k) => '<div class="tm-prirow"><b>' + k + '</b><span class="tm-pricount">' + st.freq[k] + '</span></div>').join('') + '</div>'
            : '<div class="tm-empty-logo" style="height:93px">' + logoHtml('red') + '</div>';
        const heldRow = (st.held !== null && st.held !== undefined)
            ? '<div class="tm-itemrow">' + '<b>Held</b>' + '<span class="tm-ipill tm-ipill-grey' + zc(st.held) + '">' + st.held + '</span></div>' : '';
        const stowedRow = (st.stowed !== null && st.stowed !== undefined)
            ? '<div class="tm-itemrow">' + '<b>Stowed</b>' + '<span class="tm-ipill tm-ipill-yellow' + zc(st.stowed) + '">' + st.stowed + '</span></div>' : '';
        const inductedRow = (st.inducted !== null && st.inducted !== undefined)
            ? '<div class="tm-itemrow">' + '<b>Inducted</b>' + '<span class="tm-ipill tm-ipill-pink' + zc(st.inducted) + '">' + st.inducted + '</span></div>' : '';
        const manifestedRow = (st.manifested !== null && st.manifested !== undefined)
            ? '<div class="tm-itemrow">' + '<b>Manifested</b>' + '<span class="tm-ipill tm-ipill-purple' + zc(st.manifested) + '">' + st.manifested + '</span></div>' : '';
        panel.innerHTML =
            pickBoxHtml(pk) +
            '<div class="tm-box tm-itemsbox">' +
                '<span class="tm-titlerow"><span class="tm-drvtitle">Sort</span>' + recallBtnHtml('sort') + '</span>' +
                manifestedRow +
                inductedRow +
                stowedRow +
                heldRow +
                '<div class="tm-itemrow"><b>Staged Items</b><span class="tm-ipill tm-ipill-blue' + zc(st.stagedItems) + '">' + st.stagedItems + '</span></div>' +
                '<div class="tm-itemrow"><b>Departed Items</b><span class="tm-ipill tm-ipill-green' + zc(st.goneItems) + '">' + st.goneItems + '</span></div>' +
            '</div>' +
            driversBoxHtml(drv, roster) +
            psBoxHtml(ps) +
            '<div class="tm-box tm-pribox"><span class="tm-drvtitle">Priority Counter</span>' + priBody + '</div>';
        panel.querySelectorAll('[data-drv]').forEach((el) => el.addEventListener('click', () => { drvView = el.getAttribute('data-drv'); drvTime = null; renderPanel(); }));
        panel.querySelectorAll('[data-drv-back]').forEach((el) => el.addEventListener('click', () => { drvView = null; drvTime = null; renderPanel(); }));
        panel.querySelectorAll('[data-drv-time]').forEach((el) => el.addEventListener('click', () => {
            drvTime = { mins: parseInt(el.getAttribute('data-drv-time'), 10), label: el.getAttribute('data-drv-label') };
            renderPanel();
        }));
        panel.querySelectorAll('[data-drv-back-time]').forEach((el) => el.addEventListener('click', () => { drvTime = null; renderPanel(); }));
        panel.querySelectorAll('[data-recall]').forEach((el) => el.addEventListener('click', () => recallSweep(el.getAttribute('data-recall'), el)));
        panel.querySelectorAll('[data-pick-home]').forEach((el) => el.addEventListener('click', () => window.open(rodeoPageUrl(), '_blank')));
        panel.querySelectorAll('[data-pick-link]').forEach((el) => el.addEventListener('click', () => {
            const href = pk && pk.links && pk.links[el.getAttribute('data-pick-link')];
            if (href) window.open(allPaths(href), '_blank');
        }));
        panel.querySelectorAll('[data-pick-cpt]').forEach((el) => el.addEventListener('click', () => {
            const href = pk && pk.links && pk.links.cpt && pk.links.cpt[el.getAttribute('data-pick-cpt')];
            if (href) window.open(allPaths(href), '_blank');
        }));
        const colsEl = panel.querySelector('.tm-pricols');
        // (no columns element in the empty state - nothing to size)
        if (colsEl && keys.length) {
            const cols = Math.min(2, Math.ceil(keys.length / 6));
            colsEl.style.setProperty('width', (cols * 62 + (cols - 1) * 14) + 'px', 'important');
        }
    }

    function driversBoxHtml(drv, roster) {
        const head = (nameCell) =>
            '<div class="tm-drvhead"><span class="tm-drvname">' + nameCell + '</span><span class="tm-drvnum">REQ</span><span class="tm-drvnum">ACC</span><span class="tm-drvnum">PEN</span></div>';
        const nums = (o) =>
            '<span class="tm-drvnum"><span class="tm-ipill tm-p-req' + zc(o.req) + '">' + o.req + '</span></span>' +
            '<span class="tm-drvnum"><span class="tm-ipill tm-p-acc' + zc(o.acc) + '">' + o.acc + '</span></span>' +
            '<span class="tm-drvnum"><span class="tm-ipill tm-p-pen' + zc(o.pen) + '">' + o.pen + '</span></span>';
        if (!drv) {
            return '<div class="tm-box tm-drvbox"><span class="tm-drvtitle">Drivers</span><div class="tm-drvhint">Open the DSPS page to load driver counts</div></div>';
        }
        if (drvTime) {
            const esc = (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
            const list = (roster && roster.byStart[drvTime.mins]) || [];
            const rows = list.map((d) =>
                '<div class="tm-dlist-row"><span class="tm-dlist-name" title="' + esc(d.n) + '">' + esc(d.n) + '</span>' +
                '<span class="tm-dlist-st tm-st-' + d.s + '">' + esc(d.l) + '</span></div>').join('');
            const win = (drvView && drv[drvView]) || null;
            const counts = win ? '<span class="tm-splitpill"><span class="tm-p-req">' + win.req + '</span><span class="tm-p-acc">' + win.acc + '</span></span>' : '';
            return '<div class="tm-box tm-drvbox tm-drvdetail tm-drvlist">' +
                '<div class="tm-drvhead"><span class="tm-drvname"><span class="tm-drvback" data-drv-back-time="1">&lsaquo; ' + drvTime.label + '</span></span>' + counts + '</div>' +
                '<div class="tm-drvrows">' + (rows || '<div class="tm-drvhint">' +
                    (roster ? 'No drivers listed for this start time' : 'Loading driver list...') + '</div>') + '</div></div>';
        }
        if (drvView && drv[drvView]) {
            const rows = drv[drvView].times.filter((t) => (t.req + t.acc + t.pen) > 0).map((t) =>
                '<div class="tm-drvrow tm-drvclick" data-drv-time="' + t.mins + '" data-drv-label="' + t.label + '"><span class="tm-drvname">' + t.label + ' <span class="tm-drvchev">&rsaquo;</span></span>' + nums(t) + '</div>').join('');
            return '<div class="tm-box tm-drvbox tm-drvdetail">' + head('<span class="tm-drvback" data-drv-back="1">&lsaquo; ' + drvView + '</span>') +
                '<div class="tm-drvrows">' + rows + '</div></div>';
        }
        const rows = DRV_WINDOWS.filter((w) => drv[w] && (drv[w].req + drv[w].acc + drv[w].pen) > 0).map((w) =>
            '<div class="tm-drvrow tm-drvclick" data-drv="' + w + '"><span class="tm-drvname">' + w + ' <span class="tm-drvchev">&rsaquo;</span></span>' + nums(drv[w]) + '</div>').join('');
        return '<div class="tm-box tm-drvbox">' + head('<span class="tm-drvtitle">Drivers</span>') +
            (rows || '<div class="tm-drvhint">No driver counts for this shift yet</div>') + '</div>';
    }

    function psBoxHtml(ps) {
        if (!ps) {
            return '<div class="tm-box tm-psbox"><span class="tm-titlerow"><span class="tm-drvtitle">Problem Solve</span>' + recallBtnHtml('ps') + '</span>' +
                '<div class="tm-empty-logo" style="height:96px">' + logoHtml('purple') + '</div></div>';
        }
        const head = '<div class="tm-psrow tm-pshead"><span class="tm-psname"></span><span class="tm-psnum">TO FIX</span><span class="tm-psnum tm-psfix">FIXED</span></div>';
        const rows = ps.rows.map((r) =>
            '<div class="tm-psrow"><span class="tm-psname">' + r.name + '</span>' +
            '<span class="tm-psnum"><span class="tm-ipill tm-ipill-orange' + zc(r.o) + '">' + r.o + '</span></span>' +
            '<span class="tm-psnum tm-psfix"><span class="tm-ipill tm-ipill-purple' + zc(r.f) + '">' + r.f + '</span></span></div>').join('');
        const total = '<div class="tm-psrow tm-pstotal"><span class="tm-psname">Total</span>' +
            '<span class="tm-psnum"><span class="tm-ipill tm-ipill-orange' + zc(ps.toFix) + '">' + ps.toFix + '</span></span>' +
            '<span class="tm-psnum tm-psfix"><span class="tm-ipill tm-ipill-purple' + zc(ps.fixed) + '">' + ps.fixed + '</span></span></div>';
        return '<div class="tm-box tm-psbox"><span class="tm-titlerow"><span class="tm-drvtitle">Problem Solve</span>' + recallBtnHtml('ps') + '</span>' + head + '<div class="tm-psrows">' + rows + '</div>' + total + '</div>';
    }
    // The empty-box mark: the flat X (red for priorities, purple for
    // Problem Solve) turning slowly, the smile resting still beneath it.
    const X_RED = 'data:image/png;base64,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';
    const SM_RED = 'data:image/png;base64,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';
    const X_PUR = 'data:image/png;base64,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';
    const SM_PUR = 'data:image/png;base64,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';
    function logoHtml(color) {
        const x = color === 'red' ? X_RED : X_PUR;
        const sm = color === 'red' ? SM_RED : SM_PUR;
        return '<div class="tm-logo"><img class="tm-logo-x" src="' + x + '"><img class="tm-logo-sm" src="' + sm + '"></div>';
    }

    // ---------- recall button ----------
    // Beside the "Overview" heading, with no background: the Flex X and
    // the Amazon smile under it (the user's own photo, recoloured to a
    // pale glossy pink), nearly touching. A click opens the dwell page
    // in the smallest window the browser allows, in the bottom-right
    // corner; each app fires its own signed data call, the listener
    // above harvests Held, Stowed and Problem Solve, the window closes
    // repaints - no page refresh. While it runs, the smile orbits the X
    // counterclockwise; when it finishes, the smile settles back under
    // the X. The whole sweep is capped at five seconds.
    const X_FLAT = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAF8AAABeCAYAAABFEMhQAAAWO0lEQVR4nO2de5QV1ZXGf4i0vAp5KQ9BMIISQBGKl68BZHxBghGMM+KI8ZFYcSYxY5xxzGg0K0tjMhM1aiZlMj5GI0rUoCAaARVRRMBCMNAiyvvVQAM2RwShgfnjOxf6UXXvrXOrdWYl31quxu6qOufuOmefb397n3Mbbbjg6/wVXw6O+LI78JeMvxr/S0SDG9/zg5YN3UZDwvODrp4ftG+IZzdqCJ/v+UFH4CzgINAKmG+icGnmDTUQPD84AugFdAbaA7uAuSYKK7Ns58gsH+b5wdHAICAEugBHAR8C9wH/L4zv+cExwFjgXqBZjT9dDDzv+UFHE4UVWbSVycj3/KAMOBO4GxiccNkgE4XvltxYA8Hzgz5AV+BvgFsSLrsfeBZYb6JwValtlmx8zw9aAOOB3xZx+UvAbGCZicIXSmo4I3h+0AQYBQwAflzELQuBnwFTTRR+XkrbWSy4rYCTirx2FPAd4BzPD87LoO2SYH37mWi0F2N40EsaiGZJScjC+O2A5imu/wowAjjd84PhGbRfCgYBFwL/mPK+auCzUhvPwvi7gf0p7zkF+FtgqOcHPTPoQ2p4fnAGcAHwr4gYpMFuxIRKQhbG3wZsdrjvLOCbwEWeH5yaQT+Khm3vbOBWh9urgX1At1L7UbLxTRR+AmxFnD4tBqDF+huWbTQ4PD84ATgN+GfcqPa/ATuB7Z4fpJ0xtZBVhLsW+J3jvf2B64Hxnh8k0dRM4PlBc/TCfwh0cHjE7UAbtM4BlOQyszJ+BLwPvOJ4fwfgdGCc5wf9MupTLXh+cCJwJfBdwMXN/TvQAwVbTYAKoEUpfcrE+CYKtwILgPeA/3Z8zAgUWV7v+cGILPqVg+cHrRGr+S9gpMMjXgEmoIj3N2iNG4ZkB2cUZXwbweaFicL5KCRfB/weMYK06IFewlmWjWSFY4AHHO/9ELnVz4FPgaZAJdKrltS80POD1p4f9PD8oHsxD84b4drotTdwNKKTFcAWE4Xb8tzTAbgOaI0WNRd8BLyI9KAnTRTucXmI1Wk6Am+hYDAtHkED9OvAFGT8NWiGv53rl+cHjRB7OxF9boAlwBsmCvclPTzR+JaO/RgYV+Nh09ALmAe8b6Iwdtp5fuABV6HFaQSaomkxH5gLzDZR+Mc0N3p+0AppTB2AG9EimxaTEKU8A1iJNJ1qYBmyBcjYrVC0ew4iD/3sfZOAl4F3TBSujGugnvFtyD0SmJ6nYyEwE5hhonBn3AWeHwyyHWkPXINcSlpsRx96ponCZ4q5wfODrsB5wFBEY9NE3zk8i9xmX2ToeUjT2WiicI1tpz2KFXrYn0kuZD1wmYnCt+r+Ic7nn0R+wwMEwBjyj+j3gTdRGD63wPOS0BZ9qIGeH3ylyHt8pNdci5vhpwMGuY/XgDfQLKzMGd5iD5oJl5JseJC0/mbcH2oZ3/r4i4vs5ARgtKVw9WAVPwOUARuQy3JBJ+BrFKB1nh808fzgFORirnJsazFiMN0RszkKGbgdWmRzbZUhunobEtkKwqqntVB35O8Hzk3R2euA8zw/+F7cH00UbgQmIhl5I/B0imfXRG8UA5xkA6U43Gj7c5tjG1PQCO0FeGjBX8HhwXOk5wedPT84HbnRv0PCXLGoF9TF+fxy4KspO/4E8A7wnInCWJ3H+shhaFQFuK0BrwHlwMcmCn9ln9sc+BZwEfL1LrgbuAz5+T/Z361ELvNpNCg7oYHZBcUMRY34GuhpovDjmr+IM/5o9NbTIre6LwHWxOU7PT9oiyLZ7sCDDm2AmMSdyEXsQBL1SOByx+dNBBohvWcuitbLgHeBTSYKV3h+cDwKAAcDfXCLkP8e0dN1uV/U9fmNgQ8cHgyahgPRVIyVW00UbkcMpgx3F9QEuAMt+GOB83E3/Fxkg/6IQm4EViMuv8ZE4Qp7XXvgBCSFuxh+GaLsQ2uKcbWMb6JwP7AXiPXhReCfkDtpYylrPZgonItoagXwlGM7IIbRD710F7yHCEE/5Ns/RvL4XmAV4Hl+MMTzg4GIcg6zP9OiGkXJuRKaprk/1DOQicL1KCJ8wqEhkGI4BgUdsTBR+GfkWzcgTu0iR+fWEBcsRry9ExoEnyEfvxf599XAcWgmD0XMzlXwexoZ/jlgEdDYephEbWcX8Gfkw11wIzDC84NTLX2tBxOFr6BgbQYSvL4oLEBGOAGN8IOotGUJWszXIw5/AOn9E3AT4wAeRS/4aCTObUEaUVNIML6Jwo+At4E5SCRzwY+Aq4EBnh/EJtitT33MtvN9pOk0JP4HGXkfegk7UdXFBmCBicJZaNS3RVr97aSjkzkY4D/QbNmOPmMZVl/KyTKJqqaJwjlo9JcDTzp0AOAGtBhek6edvWj0b0Uj0HXBL4QnUdR9MjLKDuTymgLta5SBNEW53YuRNuWC120b3dHsWY9eZkdq2Lxg3Y7nB81QycflFB/91sVzwBQThY8XaKsrKi1xya3mw1wkK1cjf78ZcfpFJgprsS7PD0ai4qjejm29jlzZKrR+rARWxmlTBfV8E4W7ganINfzasUPjgOM8P+huExtJba1D7uCXyO9mgU2IzTRCrKMKMZsPgT/UvNDzg7ORu3A1/HTk33egmVyJ3Fhs3FRUMsW6hnLkk3/m2LG7ED38lg1akvCqbechNHpKQe5ZnVEEvgYFUdWo4uwASKvx/OBC4KeI87vgLdtOC2A5ml1bgNV2ANdDqnJBzw+GoiCjPYoyXfAYcgMzkuod7QI9AfnfviiQSouHkY/thkb6LGSUYxDNbG5/fyJwLKLILunLXSjpMhK93AX2vy1otq2zGlc9pK7VtEVOI9H0utuhsyBDvAX8tma4XaedEUirWYgKm9JoKc8hv7sNsY3OwH8idXIVErkqkBxcjQK10x0+xx7gcWAIci8zUDS7HdWj5k2lpk6gWxpqUBDiys+HI03mEs8PkqSI14F7kL9+LsWz56EP7yOfuxiplbl/V5soXIAEsl3AzbgZHmAySqS0QS96t/1ZWcjw4F69MBNx5ErkRlwwHrmEcz0/iFVRbVXETuQuflnEM3ciX9sHzazuaGRPNFFYYaLwExOFGz0/aIeCn9vsTxc8j4zeBMUD5eilb02azXXhZHwrG9+O4oBFiC+74AYkBY+zu1ni2soxkyNRHJCEnYiVdUUL7WvIGCOQXwcOlZGMBP4B93rLyWjmd0azczZa0CtIUTqZRX3+sWiKn4r7GjAZBVevmyicmaet64DjkbpYs+PT0AisRoJZM/v/u4AH7GjvgHx9P9tPF8P/BiVauttnb0WubKmJwtRSTBa1mltQDLCT9KXWOVyMMkhf9fwgH8f+CGkjdyFaCFos19jfb0M1NsuQrvKjGkyjN5plV+Bm+AdQlNwPvYBtyB3OR6QgNbKqWNsJfII+lKsaOhaxhgs8P7ggoZ3XkBraxP68HGXdzkfr0B/QyJ9jovA9E4UHoVaN5ljSpUlrog0qCmuKaOQqNBg2k75EHsh2Q9wM26HjgMZoQU2Ly5EA1cbzg1XA8pwBc7CVcQB4fnAQMZnFyOdWAXvq3oN2ntyEeL8LfocyXbvQSF+GKvNWAdtcdylmvhXUhugXIip3heNjXkIL+TMmChcV2W6jmka3FQbD0QC7Azd1cgVavPsjrb8cuZh5SK+pcnjmIWS+CdpE4ZtoAS3HPQ4YRcpcacxoH2jvD3Ez/GKkyRyPfPwqxJ4+RaO9JMNDA+1At0HMIqToXe/4mIuALvmEuCR4ftALGI1EMpeNa5vQgj0EBYOTUQRbDiw2UbjW4Zn10GDb/00U/gnFAWW41+3fiWhs0bC54z4k7wcuBm+iwisPJVtexkbINgWaCRr67IUZKB23t4RnzEyqiouDVSpPQxvuXLAYpRj3oJc/DSizdUKrPT9wTbDUQ0Mb/2REQUvZu9QbqCxmj0ANzCqhvX4oUt2N0n65hRYThVUmCneU8OxaaDDjW9YzDBWtllJJdiUqOEqD5SRv4S8GI+wzhqA60cQa+1LQIMb3/OBMVNc+GtVPuuBBRBNbA8fZhE5RsMLWYrRz0AUtUeS8GwVnZzk+Jy8yN77d0jkMjRjXIOIBVEEwAEWRryVJz0mwWssslMJ0Kc46GjE1D21TOtrhGXmRqfGtyNYL6eOuoyVEkWhPFCkPRmfdxGaD8sFE4TxEETfiXhUxFtHVmzw/cCnuTUSm5+0gbfwbaNS74DGUbVqMamx6oAizORLOcpFrM/RiyoAd+U7/MFG40A6KvWgUd3Ho16WoErqd5wd7s+L5WZ23cwTK6FyKe1A1DeU+D6AXMB1JtYd2g9gc8vEoypyAXs4fUT3OShOF5Xn6eBmioIOR7JAWm4FL0Kx8r0YRrTOycjsTULWBq+EfRaO7F5o9S1Dfjs1dYH3+ych409CC6CMuPhW42vODIUkNmCh8CglkS1HeNS06oODrMuAGu+esJJRsfLvAnosM44Kb0EhfiEb+RuQOq1GYj+cHXdA6cg6qMojDD1FKMrEfNisWIlVykmN/x6LPOt4WWDmjJONbX3olbvIxyK9fgtzHKlTKMZvDGsp6u5d2FFJKJxR43m2oQDdxZ43duFyNkiH1dggWifNQ7qKksyKcfb7dZf1N4BeObT+CRlAHNBKfQEapQAtpY5Sm64Jm1g+KfO4GdATBavQSK+vug7UJ9AnIzZ2GuxEfB14tVAaZBCfjW9XwQpQ8TotqlHXqhBISz6NM0FoUSb6PskY+4tpDUP1mGmxGL9eg9WN6XUZkdwdegfLB3RFLc8EjKJ6YXWeraEGkrVhrhUbLJcC/pGnIYgka5T1R5e4atHguRcY/1kThZlvJcA5iJd92aAfEmu5HUeoUE4XvxF1kufsP7PWuO3KmoP5PNVFYaA/zIRRtfHsUS3+U7B7j0MG5KNF+BlprnkHldEuA8lyti/XxQ5FLc82E1cSjwBIThXlnqecHP7H9cd1KOguRhoUmCosqqS/21JFmSCD7Dm6GBxWQ9kHZoM1oK85qNPorbDutUfbpa2RjeJAu37sIZvIB4vCPObYzHDGywZ4fFCUEFlOffyTitk6LCjLsfORXt6GFdB5iNbNzZzdYHt8fUbmrHdvKh7uQYVeZKKyOu8AqseORnDDasZ1Z6PM9ni/ogwIj3/LrMWiPlQsWoGxWO8RCJiFWswJJBE1rXNseza6GMDxom9J5wBVxW/HhUP75Xg5XNbtgOMoZn1/o0KZ8R770QPz6bmqfKVwsJiFX46FF+l4OF1cdhSjmZ2ix7YXK9651aCctHkMD4t6YpDsAnh+MQWyuE8olu2AacqlvJ60Bscb3/KAbkoOvJ/1RACBJuD2HD4KbilwOyM9vQi6mL6KXQ3Cnei54FkkFT9li3Hrw/OAc5HoOkhxVF8IbaBb93m62q4Ukt3MaUvFcDH8TKkzdj2jegyh6nYR8YRXaoNAXafZX8cUaHkSVB6DoPBa2Om4qSpy7npw4DBVsnR33x3rGt/tmB5GyasDiDnvvfpQLfQFJwftMFB4wUZhTHlsgIe10ij+HuS5modLAyPH+K4GTPD+4JOkCO1pnotH/iGM7PUk45CNu5B+DjjFMi4koMPJRFPsWGtmNqHHokA3U2tvfJaqQBTAL9f0IFCW7HiPwbeAEzw/G5Tmu4F0ThdehfMCrju3EalJxDbpkoPahaWzQSJmOXEyEfB6eH7S1gVruv+87tAMqkN2LePlMVGHQCveDNH6BYotRBa5bilhaqvPecrCDrhbijny5n3Rh9mIUmjdHVcIrkav5IFdnaetuxiAjnY37dvpbUCVDFZIOWqNpvd3+rMJ9cXwSLcQLkzJVnh9chNjPFrSdKA3OQC55nk1vxo78NPUxubMKNqPi1grkciqpvUPjOCSSjcfd8A9xOGewBvnRrkj/n4POx9mBu2++HLGbkXGjFMDoCxfuQbPuVkRZi0UZmrHx5+1YTCzyYS8iMaklMnxb9OHnoIh2e41rW6AP5rq4vohGzgD0wRehUb4JnV05x0ThQyiG2I3KxV1wLUpTnpl0gc0HzEWxT5qD+05BbvlQOXmc2+mE6OHYPA+ahhhNX/T2n0LywXy7izAXK3RBpR/Xoz1cLngFzaacvl+OFtwPgc9ipOIALeS5c3JccCOw1kRh4i5IKwCOQ7R6LCqoTcJNyBbvorpPAxyIO29nE5pSP637N4tfo+nTGZ1M8j4y/PPUdjUdkRFuxt3wTyBt/3O0iK9GyfNKE4VJVQvTUeS8HPdF+B6gm5fnmy1scDYJqbIvoc9fF1tQrnk0h1OjjU0U7jNRuD8pwu2BfHMTZMRjUKCUG017EJN5Hhl8AFqwDiBqeTIKLsbgVikAOmqmDRrtL9t/r7P/v6tApcJJSAxshF7Yo459uBUxnE0mCt9IaKsZconXoLVoFxosZYgEtLb/fYxsNt9EYQSFz1Lui448PxKtD5+gCt7cdpyd9veRicLF9p62KLL7Lu77n55F07gM7b/9HEv1TMIRwgn9b4EGwiiSZ3IhPIyM+oSJwtV52uqGjooZjghGI8T8cgccbUcDZ42JwtlQnKTcBhm7JXI13RCv/wy9zXVosd2LZkQ35GbSFrfm8BKacQa5tCrb/pMue588P2iKCl8vxj0r9hQiES+aOscz1mmrMfIUB5CNcl900BWtjfuB/bmccppMViv0Nluh0V6ZG4W2iqwrKuf+Hu4j/gXEiHag/MF+2+bypGlfLDw/+DlSUhP1nAL4OZp9W+wRZYXaa4n63hIOraW1kKZcsClQlbAXqQMy/K24VwJMRmvLQURXP0czammphrd4Gq1Z23E7Wv5mJLsYzw9OLFSxZqLw09w/k65JU7ezN09NZHMkQbsafhLSew4gtvIG4vDbOXxcekkwUfgeWjx3IerngjvRIuoar9RC0cY3+lagJLTCzZ+uRZFrV8Tb30XVDes5fDzwBofnxsLKxPehtcn1KLGxQNOkbFgaZFWr6RLM7EIGHoxG5EfI6J8gRlBlojBxyrrC6FsvJqM6UBf1dihaSF2+iaIWsqjVbEf6ryzahGpdPDTS30SL6ybEoBpkG04Ottb/caQLBaQ/VHUQ+SPaopDFyO+DjFgsqpGxT0OazzIkGexBtHIHbifMpoINdCYiCvhQytvLgJ5JAlyxyGpzRGweNAYrkATdFgVoVcjPbwYeNVFY8pc9poHd5/W2PcNhA8UFYh8iYtDZJHxlSbHIYuSXI3XvrgLX3YsKWE9EzGY5ygytN1H48Rdt+JowOlx7E6qgKMSufoWU0/Ve8hcpFIUsztupRLnUWaiibXnMZa+iiHgwGjVrUWS8mwy+2jQLmCh8GM3KW4jfxXgfKiq4FOUmNtufzsjs1BFbq98T0caOKLrLnTvfBunYFYjNbEMLrEF0skEX2DSwNTtjkAjWHrGa5kgm6IIi1uVI7nihlLYy2xBnT5zaYk+KGogEpjaIPr5s29qKGIZB/n7J/yXDA5gonGIX0o4oAdIIEYMj0OzeiTSuklwONMB5OzlYf3gRyvisRrnbCsRuVhZ7At+XBauINkdMrj8y+GoOf8HBatdDjnJoMOPnYPVuD0m7a7LaRvlFwNM33e0zUbjHbrYz6OjGYtldXjTESVOtSqVgfyn4X17dXBa4/OABAAAAAElFTkSuQmCC';
    const SMILE_FLAT = 'data:image/png;base64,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';
    const SMILE_ORANGE = 'data:image/png;base64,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';
    let recallBusy = false;
    let drvView = null;
    let drvTime = null;
    function recallBtnHtml(kind) {
        return '<span class="tm-recallbtn" data-recall="' + kind + '" title="Recall">' +
            '<img src="' + X_FLAT + '" style="top:0;width:12px;height:12px;">' +
            '<span class="tm-orbit"><img src="' + SMILE_FLAT + '" style="top:12px;width:14px;"></span></span>';
    }
    // The smile's orbit: 1 = spinning up / running, 2 = gliding home.
    // The glide is a fixed 400ms ease to exactly 0 degrees - the old
    // speed-decay settle could run out of speed mid-circle and strand
    // the smile at a random angle.
    let orbitMode = 0, orbitAng = 0, orbitSpd = 0, orbitRaf = null, orbitHome = null, orbitEl = null;
    function orbitTick() {
        const orb = orbitEl;
        if (!orb) { orbitMode = 0; orbitRaf = null; return; }
        if (orbitMode === 1) {
            if (orbitSpd < 5) orbitSpd += 0.25;
            orbitAng = (orbitAng + orbitSpd) % 360;
        } else if (orbitMode === 2) {
            if (!orbitHome) orbitHome = { t: performance.now(), from: orbitAng };
            const pr = Math.min(1, (performance.now() - orbitHome.t) / 400);
            const e = 1 - Math.pow(1 - pr, 3);
            orbitAng = orbitHome.from + (360 - orbitHome.from) * e;
            if (pr >= 1) {
                orbitAng = 0; orbitMode = 0; orbitHome = null;
                orb.style.transform = 'rotate(0deg)';
                orbitRaf = null;
                return;
            }
        } else { orbitRaf = null; return; }
        orb.style.transform = 'rotate(' + (-orbitAng) + 'deg)';
        orbitRaf = requestAnimationFrame(orbitTick);
    }
    function orbitStart(btn) {
        if (orbitMode !== 0) return;
        orbitEl = btn ? btn.querySelector('.tm-orbit') : null;
        orbitMode = 1; orbitSpd = 0.5; orbitHome = null;
        if (!orbitRaf) orbitRaf = requestAnimationFrame(orbitTick);
    }
    function orbitStop() {
        if (orbitMode !== 1) return;
        if (orbitAng < 1 || orbitAng > 359) {
            orbitAng = 0; orbitMode = 0;
            if (orbitEl) orbitEl.style.transform = 'rotate(0deg)';
            return;
        }
        orbitMode = 2; orbitHome = null;
    }

    function recallSweep(kind, btn) {
        if (recallBusy) return;
        recallBusy = true;
        orbitStart(btn);
        const heldBefore = heldTs(), stowedBefore = stowedTs(), psBefore = psTs();
        const firstPage = kind === 'ps' ? 'problemsolve' : 'dwell';
        let w = null;
        try {
            const L = Math.max(0, (screen.availWidth || 1400) - 4), T = Math.max(0, (screen.availHeight || 900) - 4);
            w = window.open('https://logistics.amazon.com/station/dashboard/' + firstPage, 'iroutRecall', 'width=100,height=100,left=' + L + ',top=' + T);
        } catch (e) {}
        // A script cannot minimize or hide a window, but it can hand the
        // focus straight back, so the little window stays BEHIND this one
        // (fully covered when the browser is maximized).
        if (w) {
            try { w.blur(); } catch (e) {}
            try { window.focus(); } catch (e) {}
        }
        // ...and pin it: smallest size the browser allows, hard against
        // the bottom-right corner, re-applied for the whole sweep - a
        // navigation inside the window can restore its size or place.
        const pinWindow = () => {
            if (!w) return;
            try { w.resizeTo(10, 10); } catch (e) {}
            try { w.moveTo(Math.max(0, (screen.availWidth || 1400) - 3), Math.max(0, (screen.availHeight || 900) - 3)); } catch (e) {}
        };
        pinWindow();
        const keepBack = w ? setInterval(() => {
            try { w.blur(); } catch (e) {}
            try { window.focus(); } catch (e) {}
            pinWindow();
        }, 200) : null;
        const finish = () => {
            if (keepBack) clearInterval(keepBack);
            if (w) { try { w.close(); } catch (e) {} }
            orbitStop();
            recallBusy = false;
            run();
        };
        if (!w) { finish(); return; }
        const t0 = Date.now();
        let phase = kind === 'ps' ? 2 : 0;
        const iv = setInterval(() => {
            const el = Date.now() - t0;
            if (phase === 0) {
                if (heldTs() > heldBefore || el > 1700) {
                    phase = 1;
                    try { w['loc' + 'ation'].href = 'https://logistics.amazon.com/station/dashboard/stow'; } catch (e) {}
                }
            } else if (phase === 1) {
                if (stowedTs() > stowedBefore || el > 3400) {
                    clearInterval(iv);
                    finish();
                }
            } else if ((psTs() > psBefore && Date.now() - psTs() > 900) || el > 5400) {
                // Problem Solve answers in chunks; closing on the first
                // chunk would cut the later ones, so the sweep waits
                // until the chunks have been quiet for a moment.
                clearInterval(iv);
                finish();
            }
        }, 250);
    }


    // ---------- guided tour ----------
    // Info button beside the Overview heading: opens a popup, first a
    // language choice, then step-by-step cards highlighting each part
    // of the panel. Seven languages; Persian and Arabic are RTL.
    const TOUR_LANGS = [
        { id: 'fa', label: 'فارسی', rtl: true },
        { id: 'en', label: 'English' },
        { id: 'fr', label: 'Français' },
        { id: 'hi', label: 'हिन्दी' },
        { id: 'ar', label: 'العربية', rtl: true },
        { id: 'es', label: 'Español' },
        { id: 'de', label: 'Deutsch' }
    ];
    const TOUR_UI = {
        fa: { pick: 'زبان را انتخاب کنید', pickSub: 'با هم قدم‌به‌قدم پنل را مرور می‌کنیم.', next: 'بعدی', back: 'قبلی', done: 'تمام', step: 'قدم {a} از {b}' },
        en: { pick: 'Choose your language', pickSub: 'We will walk through the panel together, one part at a time.', next: 'Next', back: 'Back', done: 'Done', step: 'Step {a} of {b}' },
        fr: { pick: 'Choisissez votre langue', pickSub: 'Nous parcourrons le panneau ensemble, une partie à la fois.', next: 'Suivant', back: 'Retour', done: 'Terminé', step: 'Étape {a} sur {b}' },
        hi: { pick: 'अपनी भाषा चुनें', pickSub: 'हम पैनल को एक-एक भाग करके साथ में देखेंगे।', next: 'आगे', back: 'पीछे', done: 'समाप्त', step: 'चरण {a} / {b}' },
        ar: { pick: 'اختر لغتك', pickSub: 'سنمر على اللوحة معًا، جزءًا بعد جزء.', next: 'التالي', back: 'السابق', done: 'انتهى', step: 'الخطوة {a} من {b}' },
        es: { pick: 'Elige tu idioma', pickSub: 'Recorreremos el panel juntos, una parte a la vez.', next: 'Siguiente', back: 'Atrás', done: 'Listo', step: 'Paso {a} de {b}' },
        de: { pick: 'Sprache wählen', pickSub: 'Wir gehen das Panel gemeinsam durch, Teil für Teil.', next: 'Weiter', back: 'Zurück', done: 'Fertig', step: 'Schritt {a} von {b}' }
    };
    const TOUR_STEPS = [
        { target: 'chips',
          fa: ['چیپ‌های روت‌ها', 'روی هر مربع، اسم روت و تعداد آیتم‌ها همیشه دیده می‌شود؛ نیازی به نگه داشتن موس نیست. عدد اول پراریتی است و عدد دوم تعداد آیتم. رنگ مربع وضعیت روت را نشان می‌دهد: زرد در حال انجام، نارنجی اختصاص‌یافته، آبی آماده، سبز حرکت‌کرده و خاکستری تمام‌شده. روت زرد فقط پراریتی و روت حرکت‌کرده فقط تعداد نشان می‌دهد.'],
          en: ['Route chips', 'Every square always shows the route name and its item count, no hovering needed. The first number is the priority, the second is the item count. The colour shows the route status: yellow in progress, orange assigned, blue staged, green departed, grey finished. Yellow shows priority only and departed shows count only.'],
          fr: ['Étiquettes des routes', 'Chaque carré affiche toujours le nom de la route et son nombre d’articles, sans survol. Le premier nombre est la priorité, le second le nombre d’articles. La couleur indique le statut : jaune en cours, orange assignée, bleu prêt, vert parti, gris terminé.'],
          hi: ['रूट चिप्स', 'हर वर्ग पर रूट का नाम और आइटम संख्या हमेशा दिखती है, होवर की ज़रूरत नहीं। पहला अंक प्राथमिकता है, दूसरा आइटम संख्या। रंग स्थिति बताता है: पीला चल रहा है, नारंगी सौंपा गया, नीला तैयार, हरा रवाना, ग्रे समाप्त।'],
          ar: ['بطاقات المسارات', 'يُظهر كل مربع دائمًا اسم المسار وعدد العناصر، دون الحاجة إلى التمرير. الرقم الأول هو الأولوية والثاني عدد العناصر. يدل اللون على الحالة: أصفر قيد التنفيذ، برتقالي مُسند، أزرق جاهز، أخضر غادر، رمادي منتهٍ.'],
          es: ['Etiquetas de rutas', 'Cada cuadrado muestra siempre el nombre de la ruta y su cantidad de artículos, sin pasar el ratón. El primer número es la prioridad y el segundo la cantidad. El color indica el estado: amarillo en curso, naranja asignada, azul lista, verde salida, gris terminada.'],
          de: ['Routen-Chips', 'Jedes Quadrat zeigt immer den Routennamen und die Artikelzahl, ganz ohne Darüberfahren. Die erste Zahl ist die Priorität, die zweite die Artikelzahl. Die Farbe zeigt den Status: Gelb in Arbeit, Orange zugewiesen, Blau bereit, Grün abgefahren, Grau fertig.'] },
        { target: 'stat',
          fa: ['باکس آمار', 'کل روت‌ها، دما و باد و تاریخ بالا؛ Departed و Staged وسط؛ At Risk و In Prog. و Stowed و Assigned پایین. روی باکس دما کلیک کنید تا مختصات هوا را ببینید یا عوض کنید. روی هر قسمت دیگر باکس کلیک کنید تا زوم شود.'],
          en: ['Overview box', 'Total routes, temperature, wind and date on top; Departed and Staged in the middle; At Risk, In Prog., Stowed and Assigned below. Click the temperature box to view or change the weather coordinates. Click anywhere else in the box to zoom it while the rest of the page blurs; click outside or press Esc to return.'],
          fr: ['Boîte aperçu', 'Total des routes, température, vent et date en haut ; Departed et Staged au milieu ; At Risk, In Prog., Stowed et Assigned en bas. Cliquez sur la température pour voir ou changer les coordonnées météo. Cliquez partout ailleurs dans la boîte pour zoomer pendant que le reste de la page se floute ; cliquez à l’extérieur ou appuyez sur Échap pour revenir.'],
          hi: ['Overview बॉक्स', 'ऊपर कुल रूट, तापमान, हवा और तारीख; बीच में Departed और Staged; नीचे At Risk, In Prog., Stowed और Assigned। मौसम निर्देशांक देखने या बदलने के लिए तापमान बॉक्स पर क्लिक करें। बॉक्स में कहीं और क्लिक करें तो वह ज़ूम होगा और बाकी पृष्ठ धुंधला होगा; बाहर क्लिक करें या Esc दबाकर वापस आएं।'],
          ar: ['صندوق النظرة العامة', 'إجمالي المسارات والحرارة والرياح والتاريخ في الأعلى؛ Departed وStaged في الوسط؛ At Risk وIn Prog. وStowed وAssigned في الأسفل. انقر صندوق الحرارة لعرض إحداثيات الطقس أو تغييرها. انقر أي مكان آخر في الصندوق لتكبيره مع تعتيم بقية الصفحة؛ انقر خارجه أو اضغط Esc للعودة.'],
          es: ['Caja de resumen', 'Total de rutas, temperatura, viento y fecha arriba; Departed y Staged en el medio; At Risk, In Prog., Stowed y Assigned abajo. Haz clic en la temperatura para ver o cambiar las coordenadas del clima. Haz clic en cualquier otra parte de la caja para ampliarla mientras el resto de la página se difumina; haz clic fuera o pulsa Esc para volver.'],
          de: ['Übersichts-Box', 'Routen gesamt, Temperatur, Wind und Datum oben; Departed und Staged in der Mitte; At Risk, In Prog., Stowed und Assigned unten. Klicken Sie auf die Temperatur, um die Wetter-Koordinaten zu sehen oder zu ändern. Klicken Sie auf eine andere Stelle der Box, um sie zu zoomen, während der Rest der Seite verschwimmt; klicken Sie außerhalb oder drücken Sie Esc, um zurückzukehren.'] },
        { target: 'box0',
          fa: ['باکس Rodeo', 'عددهای پیک به تفکیک ساعت CPT و مسیر Floor و OP و Wrap. نیمه کرمی یعنی باقی‌مانده برای پیک و نیمه مشکی یعنی کل. روی Left یا Total یا ساعت CPT کلیک کنید تا لیست آیتم‌ها باز شود. روی تایتل باکس کلیک کنید تا زوم شود و بقیه صفحه محو شود؛ با کلیک بیرون یا Esc برمی‌گردد.'],
          en: ['Rodeo box', 'Pick counts by CPT time and by Floor, OP and Wrap path. The cream half is what is left to pick, the black half is the total. Click Left, Total or a CPT time to open the item list. Click the box title to zoom it while the rest of the page blurs; click outside or press Esc to return.'],
          fr: ['Boîte Rodeo', 'Comptages de préparation par heure CPT et par parcours Floor, OP et Wrap. La moitié crème est ce qui reste à préparer, la moitié noire le total. Cliquez sur Left, Total ou une heure CPT pour ouvrir la liste. Cliquez sur le titre de la boîte pour zoomer pendant que le reste de la page se floute ; cliquez à l’extérieur ou appuyez sur Échap pour revenir.'],
          hi: ['Rodeo बॉक्स', 'CPT समय और Floor, OP व Wrap पथ के अनुसार पिक संख्या। क्रीम आधा भाग बची हुई पिक है, काला आधा कुल। आइटम सूची खोलने के लिए Left, Total या CPT समय पर क्लिक करें। बॉक्स शीर्षक पर क्लिक करें तो वह ज़ूम होगा और बाकी पृष्ठ धुंधला होगा; बाहर क्लिक करें या Esc दबाकर वापस आएं।'],
          ar: ['صندوق Rodeo', 'أعداد الالتقاط حسب وقت CPT ومسارات Floor وOP وWrap. النصف الكريمي هو المتبقي للالتقاط والنصف الأسود هو المجموع. انقر Left أو Total أو وقت CPT لفتح قائمة العناصر. انقر عنوان الصندوق لتكبيره مع تعتيم بقية الصفحة؛ انقر خارجه أو اضغط Esc للعودة.'],
          es: ['Caja Rodeo', 'Conteos de picking por hora CPT y por ruta Floor, OP y Wrap. La mitad crema es lo que falta por recoger y la negra el total. Haz clic en Left, Total o una hora CPT para abrir la lista. Haz clic en el título de la caja para ampliarla mientras el resto de la página se difumina; haz clic fuera o pulsa Esc para volver.'],
          de: ['Rodeo-Box', 'Pick-Zahlen nach CPT-Zeit und nach Floor-, OP- und Wrap-Pfad. Die cremefarbene Hälfte ist der Rest zum Picken, die schwarze die Gesamtzahl. Klicken Sie auf Left, Total oder eine CPT-Zeit, um die Artikelliste zu öffnen. Klicken Sie auf den Box-Titel, um sie zu zoomen, während der Rest der Seite verschwimmt; klicken Sie außerhalb oder drücken Sie Esc, um zurückzukehren.'] },
        { target: 'box1',
          fa: ['باکس Sort', 'وضعیت آیتم‌ها: Manifested، Inducted، Stowed و Held، به‌همراه آیتم‌های آماده و حرکت‌کرده. با زدن دکمه صورتی کنار تایتل، اطلاعات همین باکس بروز و رفرش می‌شود. روی تایتل باکس کلیک کنید تا زوم شود و بقیه صفحه محو شود؛ با کلیک بیرون یا Esc برمی‌گردد.'],
          en: ['Sort box', 'Item status counts: Manifested, Inducted, Stowed and Held, plus staged and departed items. Pressing the pink button beside the title updates and refreshes the information in this box. Click the box title to zoom it while the rest of the page blurs; click outside or press Esc to return.'],
          fr: ['Boîte Sort', 'Comptages par statut : Manifested, Inducted, Stowed et Held, plus les articles prêts et partis. Appuyer sur le bouton rose à côté du titre met à jour et actualise les informations de cette boîte. Cliquez sur le titre de la boîte pour zoomer pendant que le reste de la page se floute ; cliquez à l’extérieur ou appuyez sur Échap pour revenir.'],
          hi: ['Sort बॉक्स', 'आइटम स्थिति संख्या: Manifested, Inducted, Stowed और Held, साथ में तैयार और रवाना आइटम। शीर्षक के पास का गुलाबी बटन दबाने से इसी बॉक्स की जानकारी अपडेट और रिफ़्रेश होती है। बॉक्स शीर्षक पर क्लिक करें तो वह ज़ूम होगा और बाकी पृष्ठ धुंधला होगा; बाहर क्लिक करें या Esc दबाकर वापस आएं।'],
          ar: ['صندوق Sort', 'أعداد حالات العناصر: Manifested وInducted وStowed وHeld، إضافة إلى العناصر الجاهزة والمغادرة. بالضغط على الزر الوردي بجانب العنوان يتم تحديث معلومات هذا الصندوق وتجديدها. انقر عنوان الصندوق لتكبيره مع تعتيم بقية الصفحة؛ انقر خارجه أو اضغط Esc للعودة.'],
          es: ['Caja Sort', 'Conteos por estado: Manifested, Inducted, Stowed y Held, más artículos listos y salidos. Al pulsar el botón rosa junto al título, la información de esta caja se actualiza y se refresca. Haz clic en el título de la caja para ampliarla mientras el resto de la página se difumina; haz clic fuera o pulsa Esc para volver.'],
          de: ['Sort-Box', 'Artikelzahlen nach Status: Manifested, Inducted, Stowed und Held, plus bereitgestellte und abgefahrene Artikel. Mit dem rosa Knopf neben dem Titel werden die Informationen dieser Box aktualisiert und aufgefrischt. Klicken Sie auf den Box-Titel, um sie zu zoomen, während der Rest der Seite verschwimmt; klicken Sie außerhalb oder drücken Sie Esc, um zurückzukehren.'] },
        { target: 'box2',
          fa: ['باکس Drivers', 'راننده‌های هر ویندو: REQ یعنی لازم، ACC یعنی قبول‌شده و PEN یعنی در انتظار. روی هر ویندو کلیک کنید تا ساعت‌های شروع را ببینید و روی هر ساعت کلیک کنید تا لیست اسم راننده‌ها و وضعیتشان باز شود. روی تایتل باکس کلیک کنید تا زوم شود و بقیه صفحه محو شود؛ با کلیک بیرون یا Esc برمی‌گردد.'],
          en: ['Drivers box', 'Drivers per window: REQ is required, ACC is accepted and PEN is pending. Click a window to see its start times, then click a start time to see the driver names and their status. Click the box title to zoom it while the rest of the page blurs; click outside or press Esc to return.'],
          fr: ['Boîte Drivers', 'Chauffeurs par fenêtre : REQ requis, ACC acceptés et PEN en attente. Cliquez sur une fenêtre pour voir ses heures de départ, puis sur une heure pour voir les noms et statuts des chauffeurs. Cliquez sur le titre de la boîte pour zoomer pendant que le reste de la page se floute ; cliquez à l’extérieur ou appuyez sur Échap pour revenir.'],
          hi: ['Drivers बॉक्स', 'प्रति विंडो ड्राइवर: REQ आवश्यक, ACC स्वीकृत और PEN लंबित। विंडो पर क्लिक करके प्रारंभ समय देखें, फिर समय पर क्लिक करके ड्राइवरों के नाम और स्थिति देखें। बॉक्स शीर्षक पर क्लिक करें तो वह ज़ूम होगा और बाकी पृष्ठ धुंधला होगा; बाहर क्लिक करें या Esc दबाकर वापस आएं।'],
          ar: ['صندوق Drivers', 'السائقون لكل نافذة: REQ المطلوب وACC المقبول وPEN المعلّق. انقر نافذة لعرض أوقات البدء، ثم انقر وقتًا لعرض أسماء السائقين وحالتهم. انقر عنوان الصندوق لتكبيره مع تعتيم بقية الصفحة؛ انقر خارجه أو اضغط Esc للعودة.'],
          es: ['Caja Drivers', 'Conductores por ventana: REQ requeridos, ACC aceptados y PEN pendientes. Haz clic en una ventana para ver sus horas de inicio y luego en una hora para ver los nombres y estados. Haz clic en el título de la caja para ampliarla mientras el resto de la página se difumina; haz clic fuera o pulsa Esc para volver.'],
          de: ['Drivers-Box', 'Fahrer pro Fenster: REQ benötigt, ACC akzeptiert und PEN ausstehend. Klicken Sie auf ein Fenster für die Startzeiten und dann auf eine Zeit für die Fahrernamen und ihren Status. Klicken Sie auf den Box-Titel, um sie zu zoomen, während der Rest der Seite verschwimmt; klicken Sie außerhalb oder drücken Sie Esc, um zurückzukehren.'] },
        { target: 'box3',
          fa: ['باکس Problem Solve', 'آیتم‌های مشکل‌دار به تفکیک دسته: ستون TO FIX یعنی نیازمند رسیدگی و FIXED یعنی حل‌شده. با زدن دکمه صورتی کنار تایتل، اطلاعات همین باکس بروز و رفرش می‌شود. روی تایتل باکس کلیک کنید تا زوم شود و بقیه صفحه محو شود؛ با کلیک بیرون یا Esc برمی‌گردد.'],
          en: ['Problem Solve box', 'Problem items by category: TO FIX still needs attention and FIXED is resolved. Pressing the pink button beside the title updates and refreshes the information in this box. Click the box title to zoom it while the rest of the page blurs; click outside or press Esc to return.'],
          fr: ['Boîte Problem Solve', 'Articles à problème par catégorie : TO FIX demande encore attention et FIXED est résolu. Appuyer sur le bouton rose à côté du titre met à jour et actualise les informations de cette boîte. Cliquez sur le titre de la boîte pour zoomer pendant que le reste de la page se floute ; cliquez à l’extérieur ou appuyez sur Échap pour revenir.'],
          hi: ['Problem Solve बॉक्स', 'श्रेणी अनुसार समस्या वाले आइटम: TO FIX पर ध्यान चाहिए और FIXED हल हो चुका है। शीर्षक के पास का गुलाबी बटन दबाने से इसी बॉक्स की जानकारी अपडेट और रिफ़्रेश होती है। बॉक्स शीर्षक पर क्लिक करें तो वह ज़ूम होगा और बाकी पृष्ठ धुंधला होगा; बाहर क्लिक करें या Esc दबाकर वापस आएं।'],
          ar: ['صندوق Problem Solve', 'العناصر ذات المشاكل حسب الفئة: TO FIX يحتاج إلى معالجة وFIXED تم حلّه. بالضغط على الزر الوردي بجانب العنوان يتم تحديث معلومات هذا الصندوق وتجديدها. انقر عنوان الصندوق لتكبيره مع تعتيم بقية الصفحة؛ انقر خارجه أو اضغط Esc للعودة.'],
          es: ['Caja Problem Solve', 'Artículos con problema por categoría: TO FIX aún necesita atención y FIXED está resuelto. Al pulsar el botón rosa junto al título, la información de esta caja se actualiza y se refresca. Haz clic en el título de la caja para ampliarla mientras el resto de la página se difumina; haz clic fuera o pulsa Esc para volver.'],
          de: ['Problem-Solve-Box', 'Problemartikel nach Kategorie: TO FIX braucht noch Aufmerksamkeit, FIXED ist gelöst. Mit dem rosa Knopf neben dem Titel werden die Informationen dieser Box aktualisiert und aufgefrischt. Klicken Sie auf den Box-Titel, um sie zu zoomen, während der Rest der Seite verschwimmt; klicken Sie außerhalb oder drücken Sie Esc, um zurückzukehren.'] },
        { target: 'box4',
          fa: ['باکس Priority Counter', 'تعداد روت‌های آماده به تفکیک شماره پراریتی. با اسکرول افقی بقیه شماره‌ها را ببینید. روی تایتل باکس کلیک کنید تا زوم شود و بقیه صفحه محو شود؛ با کلیک بیرون یا Esc برمی‌گردد.'],
          en: ['Priority Counter box', 'How many staged routes there are for each priority number. Scroll sideways to see the rest. Click the box title to zoom it while the rest of the page blurs; click outside or press Esc to return.'],
          fr: ['Boîte Priority Counter', 'Nombre de routes prêtes pour chaque numéro de priorité. Faites défiler horizontalement pour voir le reste. Cliquez sur le titre de la boîte pour zoomer pendant que le reste de la page se floute ; cliquez à l’extérieur ou appuyez sur Échap pour revenir.'],
          hi: ['Priority Counter बॉक्स', 'हर प्राथमिकता संख्या के लिए कितने तैयार रूट हैं। बाकी देखने के लिए बगल में स्क्रॉल करें। बॉक्स शीर्षक पर क्लिक करें तो वह ज़ूम होगा और बाकी पृष्ठ धुंधला होगा; बाहर क्लिक करें या Esc दबाकर वापस आएं।'],
          ar: ['صندوق Priority Counter', 'عدد المسارات الجاهزة لكل رقم أولوية. مرّر أفقيًا لرؤية الباقي. انقر عنوان الصندوق لتكبيره مع تعتيم بقية الصفحة؛ انقر خارجه أو اضغط Esc للعودة.'],
          es: ['Caja Priority Counter', 'Cuántas rutas listas hay por cada número de prioridad. Desplázate de lado para ver el resto. Haz clic en el título de la caja para ampliarla mientras el resto de la página se difumina; haz clic fuera o pulsa Esc para volver.'],
          de: ['Priority-Counter-Box', 'Wie viele bereitgestellte Routen es pro Prioritätsnummer gibt. Seitlich scrollen für den Rest. Klicken Sie auf den Box-Titel, um sie zu zoomen, während der Rest der Seite verschwimmt; klicken Sie außerhalb oder drücken Sie Esc, um zurückzukehren.'] },
        { target: 'report',
          fa: ['دکمه Report', 'با R کنار Overview فرم گزارش باز می‌شود: Free Disch و PS و WIP و RTS و کامنت. Create report عکس گزارش را کپی می‌کند.'],
          en: ['Report button', 'The R beside Overview opens the report form: Free Disch, PS, WIP, RTS and a comment. Create report copies the report image.'],
          fr: ['Bouton Report', 'Le R à côté de Overview ouvre le formulaire : Free Disch, PS, WIP, RTS et un commentaire. Create report copie l’image du rapport.'],
          hi: ['Report बटन', 'Overview के पास R रिपोर्ट फ़ॉर्म खोलता है: Free Disch, PS, WIP, RTS और टिप्पणी। Create report रिपोर्ट छवि कॉपी करता है।'],
          ar: ['زر Report', 'يفتح R بجانب Overview نموذج التقرير: Free Disch وPS وWIP وRTS وتعليق. Create report ينسخ صورة التقرير.'],
          es: ['Botón Report', 'La R junto a Overview abre el formulario: Free Disch, PS, WIP, RTS y un comentario. Create report copia la imagen del informe.'],
          de: ['Report-Knopf', 'Das R neben Overview öffnet das Formular: Free Disch, PS, WIP, RTS und Kommentar. Create report kopiert das Berichtsbild.'] }
    ];
    let tourLang = null, tourStep = -1;
    function tourTargetEl(kind) {
        const panel = document.getElementById(PANEL_ID);
        if (kind === 'chips') {
            const b = document.querySelector('.html-tooltip');
            return b ? b.closest('table') : null;
        }
        if (kind === 'stat') return document.querySelector('.tm-statbox');
        if (kind === 'report') return document.getElementById('irout-report-btn');
        if (!panel) return null;
        if (kind === 'recall') return panel.children[1] || null;
        return panel.children[parseInt(kind.slice(3), 10)] || null;
    }
    function tourClearHl() {
        document.querySelectorAll('.tm-tour-hl').forEach((e) => e.classList.remove('tm-tour-hl'));
    }
    function tourClose() {
        tourClearHl();
        const ov = document.getElementById('tm-tour');
        if (ov) ov.remove();
        tourStep = -1;
    }
    function tourRender() {
        let ov = document.getElementById('tm-tour');
        if (!ov) {
            ov = document.createElement('div');
            ov.id = 'tm-tour';
            document.body.appendChild(ov);
            ov.addEventListener('click', (e) => { if (e.target === ov) tourClose(); });
        }
        tourClearHl();
        if (!tourLang) {
            ov.innerHTML = '<div class="tm-tour-card"><span class="tm-tour-x" data-tour-close="1">&times;</span>' +
                '<h3>Choose your language</h3><p>Pick a language and we will walk through the panel together, one part at a time.</p>' +
                '<div class="tm-tour-credit">Made by Komeil Salehi (Kai) &middot; @Hsakomei</div>' +
                '<div class="tm-tour-langs">' + TOUR_LANGS.map((l) =>
                    '<button class="tm-tour-lang" data-tour-lang="' + l.id + '">' + l.label + '</button>').join('') + '</div></div>';
        } else {
            const lang = TOUR_LANGS.find((l) => l.id === tourLang);
            const ui = TOUR_UI[tourLang];
            const step = TOUR_STEPS[tourStep];
            const txt = step[tourLang] || step.en;
            const el = tourTargetEl(step.target);
            if (el) {
                el.classList.add('tm-tour-hl');
                try { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) {}
            }
            const dots = TOUR_STEPS.map((s2, i) =>
                '<span class="tm-tour-dot' + (i === tourStep ? ' on' : '') + '"></span>').join('');
            ov.style.setProperty('align-items', step.target === 'chips' ? 'flex-start' : 'flex-end', 'important');
            ov.innerHTML = '<div class="tm-tour-card"' + (lang.rtl ? ' dir="rtl"' : '') + '>' +
                '<span class="tm-tour-x" data-tour-close="1">&times;</span>' +
                '<div class="tm-tour-step">' + ui.step.replace('{a}', tourStep + 1).replace('{b}', TOUR_STEPS.length) + '</div>' +
                '<h3>' + txt[0] + '</h3><p>' + txt[1] + '</p>' +
                '<div class="tm-tour-foot"><div class="tm-tour-dots">' + dots + '</div>' +
                '<div class="tm-tour-btns">' +
                (tourStep > 0 ? '<button class="tm-tour-back" data-tour-back="1">' + ui.back + '</button>' : '') +
                '<button class="tm-tour-next" data-tour-next="1">' +
                (tourStep === TOUR_STEPS.length - 1 ? ui.done : ui.next) + '</button>' +
                '</div></div></div>';
        }
        ov.querySelectorAll('[data-tour-close]').forEach((e) => e.addEventListener('click', tourClose));
        ov.querySelectorAll('[data-tour-lang]').forEach((e) => e.addEventListener('click', () => {
            tourLang = e.getAttribute('data-tour-lang'); tourStep = 0; tourRender();
        }));
        ov.querySelectorAll('[data-tour-next]').forEach((e) => e.addEventListener('click', () => {
            if (tourStep >= TOUR_STEPS.length - 1) tourClose();
            else { tourStep++; tourRender(); }
        }));
        ov.querySelectorAll('[data-tour-back]').forEach((e) => e.addEventListener('click', () => {
            if (tourStep > 0) { tourStep--; tourRender(); }
        }));
    }
    function ensureInfoButton() {
        if (document.getElementById('irout-info')) return;
        const hov = Array.from(document.querySelectorAll('h1,h2,h3,h4,div,span'))
            .find((e) => e.children.length === 0 && (e.textContent || '').trim() === 'Overview');
        if (!hov) return;
        const b = document.createElement('button');
        b.id = 'irout-info';
        b.title = 'Guide';
        b.innerHTML = '<span class="tm-info-i">i</span><img src="' + SMILE_ORANGE + '">';
        b.addEventListener('click', () => { tourLang = null; tourStep = -1; tourRender(); });
        try { hov.style.display = 'inline-block'; } catch (e) {}
        hov.insertAdjacentElement('afterend', b);
    }


    // ---------- Overview stat box + weather ----------
    const WX_KEY = 'irout.wx.v1';
    const GEO_KEY = 'irout.geo.v1';
    let wxState = null;
    let wxTimer = null;
    let wxLastFetch = 0;
    function wxData() {
        if (wxState) return wxState;
        let v = null;
        try { if (typeof GM_getValue === 'function') v = GM_getValue(WX_KEY, null); } catch (e) {}
        if (!v) { try { v = localStorage.getItem(WX_KEY); } catch (e) {} }
        if (!v) return null;
        try { wxState = JSON.parse(v); wxLastFetch = wxState.ts || 0; return wxState; } catch (e) { return null; }
    }
    function writeWx() {
        if (!wxState) return;
        wxState.ts = Date.now(); wxLastFetch = wxState.ts;
        try { if (typeof GM_setValue === 'function') GM_setValue(WX_KEY, JSON.stringify(wxState)); } catch (e) {}
        try { localStorage.setItem(WX_KEY, JSON.stringify(wxState)); } catch (e) {}
    }
    function siteCode() {
        const m = (document.body ? document.body.innerText : '').match(/\b[A-Z]{3}\d\b/g);
        if (m && m.length) {
            const counts = {};
            m.forEach((c) => { counts[c] = (counts[c] || 0) + 1; });
            return Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
        }
        return fcCode();
    }
    function fetchWeatherAt(lat, lon) {
        if (typeof GM_xmlhttpRequest !== 'function') return;
        const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon +
            '&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&timezone=America%2FToronto';
        GM_xmlhttpRequest({
            method: 'GET', url,
            onload: (resp) => {
                try {
                    if (resp.status !== 200) return;
                    const cur = JSON.parse(resp.responseText).current;
                    if (!cur) return;
                    const prev = wxState || {};
                    wxState = {
                        temp: prev.station ? prev.temp : Math.round(cur.temperature_2m),
                        feels: prev.station ? prev.feels : Math.round(cur.apparent_temperature),
                        wind: prev.station ? prev.wind : Math.round(cur.wind_speed_10m),
                        code: cur.weather_code,
                        station: prev.station || false,
                    };
                    writeWx();
                    renderPanel();
                } catch (e) {}
            },
            onerror: () => {},
        });
        fetchStationWeather(lat, lon);
    }
    // Measured temperature and wind from the nearest official station;
    // the model above only supplies the condition animation and fallback.
    function fetchStationWeather(lat, lon) {
        const la = parseFloat(lat), lo = parseFloat(lon);
        if (!isFinite(la) || !isFinite(lo)) return;
        const bbox = [lo - 0.35, la - 0.25, lo + 0.35, la + 0.25].join(',');
        GM_xmlhttpRequest({
            method: 'GET',
            url: 'https://api.weather.gc.ca/collections/swob-realtime/items?bbox=' + bbox +
                '&limit=60&f=json&sortby=-obs_date_tm',
            onload: (resp) => {
                try {
                    if (resp.status !== 200) return;
                    const feats = JSON.parse(resp.responseText).features || [];
                    let best = null;
                    feats.forEach((f) => {
                        const pr = f.properties || {};
                        const co = f.geometry && f.geometry.coordinates;
                        if (!co || typeof pr.air_temp !== 'number') return;
                        const age = Date.now() - Date.parse(pr.obs_date_tm || '');
                        if (!isFinite(age) || age > 2 * 3600 * 1000) return;
                        const d = Math.hypot(co[1] - la, (co[0] - lo) * 0.7);
                        if (!best || d < best.d) best = { d, pr };
                    });
                    if (!best) return;
                    const pr = best.pr;
                    const temp = pr.air_temp;
                    let wind = pr.avg_wnd_spd_10m_pst10mts;
                    if (typeof wind !== 'number') wind = pr.avg_wnd_spd_10m_pst2mts;
                    if (typeof wind !== 'number') wind = 0;
                    let feels = temp;
                    if (temp <= 0 && wind > 4.8) {
                        feels = 13.12 + 0.6215 * temp - 11.37 * Math.pow(wind, 0.16) +
                            0.3965 * temp * Math.pow(wind, 0.16);
                    }
                    const prev = wxState || {};
                    wxState = {
                        temp: Math.round(temp),
                        feels: Math.round(feels),
                        wind: Math.round(wind),
                        code: prev.code,
                        station: true,
                    };
                    writeWx();
                    renderPanel();
                } catch (e) {}
            },
            onerror: () => {},
        });
    }
    function fetchWeather() {
        let geo = null;
        try { if (typeof GM_getValue === 'function') geo = JSON.parse(GM_getValue(GEO_KEY, 'null')); } catch (e) {}
        const code = siteCode();
        if (geo && geo.lat && geo.lon && (geo.manual || geo.code === code)) { fetchWeatherAt(geo.lat, geo.lon); return; }
        if (typeof GM_xmlhttpRequest !== 'function') return;
        const q = encodeURIComponent('Amazon ' + code);
        GM_xmlhttpRequest({
            method: 'GET',
            url: 'https://nominatim.openstreetmap.org/search?format=json&limit=1&q=' + q,
            onload: (resp) => {
                try {
                    if (resp.status !== 200) return;
                    const arr = JSON.parse(resp.responseText);
                    if (!arr || !arr[0]) return;
                    const g = { lat: arr[0].lat, lon: arr[0].lon, code };
                    try { if (typeof GM_setValue === 'function') GM_setValue(GEO_KEY, JSON.stringify(g)); } catch (e) {}
                    fetchWeatherAt(g.lat, g.lon);
                } catch (e) {}
            },
            onerror: () => {},
        });
    }
    function askCoords() {
        let geo = null;
        try { if (typeof GM_getValue === 'function') geo = JSON.parse(GM_getValue(GEO_KEY, 'null')); } catch (e) {}
        const cur = geo && geo.manual ? geo.lat + ', ' + geo.lon : '';
        const input = window.prompt('Coordinates for weather (lat, lon). Stored only on this system:', cur);
        if (!input) return;
        const m = input.match(/(-?\d+\.\d+)\s*[, ]\s*(-?\d+\.\d+)/);
        if (!m) return;
        const g = { lat: m[1], lon: m[2], manual: true };
        try { if (typeof GM_setValue === 'function') GM_setValue(GEO_KEY, JSON.stringify(g)); } catch (e) {}
        wxState = null;
        fetchWeatherAt(g.lat, g.lon);
    }
    function ensureWeather() {
        if (wxTimer) return;
        document.addEventListener('click', (e) => {
            if (e.target && e.target.closest && e.target.closest('[data-wx-coords]')) askCoords();
        });
        let geo0 = null;
        try { if (typeof GM_getValue === 'function') geo0 = JSON.parse(GM_getValue(GEO_KEY, 'null')); } catch (e) {}
        if (!geo0 || (!geo0.manual && !geo0.asked)) {
            const g = Object.assign({}, geo0 || {}, { asked: true });
            try { if (typeof GM_setValue === 'function') GM_setValue(GEO_KEY, JSON.stringify(g)); } catch (e) {}
            setTimeout(askCoords, 2500);
        }
        wxData();
        fetchWeather();
        wxTimer = setInterval(() => {
            const now = new Date();
            const mins = now.getHours() * 60 + now.getMinutes();
            const drv = drvData();
            let driverMinute = false;
            if (drv) Object.keys(drv).forEach((w) => {
                (drv[w].times || []).forEach((t) => { if (t.mins === mins) driverMinute = true; });
            });
            if (Date.now() - wxLastFetch >= 5 * 60 * 1000 || (driverMinute && now.getSeconds() < 60 && Date.now() - wxLastFetch > 60 * 1000)) fetchWeather();
        }, 30000);
    }
    function wxKind(code) {
        if (code === undefined || code === null) return 'cloud';
        if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
        if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82) || code >= 95) return 'rain';
        if (code === 0 || code === 1) return 'clear';
        return 'cloud';
    }
    function wxFx(kind) {
        if (kind === 'snow') return '<span class="tm-stat-flake" style="left:14%;font-size:9px;animation-duration:3.6s">❄️</span><span class="tm-stat-flake" style="left:60%;font-size:8px;animation-duration:4.6s;animation-delay:1.5s">❄️</span>';
        if (kind === 'rain') return '<span class="tm-stat-rain" style="left:22%;animation-duration:0.9s"></span><span class="tm-stat-rain" style="left:52%;animation-duration:1.1s;animation-delay:0.4s"></span><span class="tm-stat-rain" style="left:80%;animation-duration:0.8s;animation-delay:0.2s"></span>';
        if (kind === 'clear') return '';
        return '<span class="tm-stat-cloud">☁️</span>';
    }
    function statValue(label) {
        const leaves = Array.from(document.querySelectorAll('div, span, td, th, p'));
        const el = leaves.find((e) => e.children.length === 0 && clean(e.textContent) === label && !e.closest('#' + PANEL_ID) && !e.closest('.tm-statbox'));
        if (!el) return null;
        let node = el;
        for (let i = 0; i < 4 && node; i++) {
            node = node.parentElement;
            if (!node) break;
            const nums = Array.from(node.querySelectorAll('*')).filter((x) => x.children.length === 0 && /^-?\d+$/.test(clean(x.textContent)));
            if (nums.length) return clean(nums[0].textContent);
        }
        return null;
    }
    function statBoxHtml() {
        const wx = wxData();
        const kind = wxKind(wx && wx.code);
        const now = new Date();
        const month = now.toLocaleString('en-US', { month: 'long', timeZone: 'America/Toronto' }).toUpperCase();
        const day = now.toLocaleString('en-US', { day: 'numeric', timeZone: 'America/Toronto' });
        const md = parseInt(now.toLocaleString('en-US', { month: 'numeric', timeZone: 'America/Toronto' }), 10);
        const dd = parseInt(day, 10);
        const hat = ((md === 12 && dd >= 21) || (md === 1 && dd <= 7))
            ? '<svg class="tm-stat-hat" viewBox="0 0 40 31"><defs><linearGradient id="tmHatRed" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f04444"/><stop offset="1" stop-color="#b91c1c"/></linearGradient></defs><path d="M5 24 Q7 9 20 4.5 Q31 1 35 8 Q37.5 13 32 15.5 Q23 18.5 14 24Z" fill="url(#tmHatRed)"/><rect x="2.5" y="21.5" width="29" height="6.5" rx="3.2" fill="#fff" stroke="rgba(22,25,31,0.14)"/><circle cx="35.5" cy="12" r="4.6" fill="#fff" stroke="rgba(22,25,31,0.14)"/></svg>' : '';
        const v = (label) => { const x = statValue(label); return x === null ? '–' : x; };
        const g = (label, short, bg) =>
            '<div class="tm-stat-g" style="background:' + bg + '"><div class="tm-sl">' + short + '</div><div class="tm-sv">' + v(label) + '</div></div>';
        return '<div class="tm-statbox">' +
            '<div class="tm-stat-top">' +
                '<div class="tm-stat-side"><div class="tm-sl">TOTAL</div><div class="tm-sv">' + v('Total Routes') + '</div></div>' +
                '<div class="tm-stat-mid" data-wx-coords="1" title="Set coordinates">' + wxFx(kind) +
                    '<div class="tm-stat-temp">' + (wx ? wx.temp + '°' : '–°') + '</div><div class="tm-stat-div"></div>' +
                    '<div class="tm-stat-min"><div>wind <b>' + (wx ? wx.wind : '–') + '</b></div><div>feels <b>' + (wx ? wx.feels + '°' : '–°') + '</b></div></div>' +
                '</div>' +
                '<div class="tm-stat-side">' + hat + '<div class="tm-sl">' + month + '</div><div class="tm-sv">' + day + '</div></div>' +
            '</div>' +
            '<div class="tm-stat-big">' +
                '<div class="tm-stat-cell" style="background:linear-gradient(160deg, rgba(61,220,116,0.95), rgba(20,160,70,0.95))">' + '<div class="tm-sl">DEPARTED</div><div class="tm-sv">' + v('Departed') + '</div></div>' +
                '<div class="tm-stat-cell" style="background:linear-gradient(160deg, rgba(90,169,230,0.95), rgba(30,110,200,0.95))">' + '<div class="tm-sl">STAGED</div><div class="tm-sv">' + v('Staged') + '</div></div>' +
            '</div>' +
            '<hr class="tm-stat-line">' +
            '<div class="tm-stat-grid">' +
                g('At Risk', 'At Risk', 'linear-gradient(160deg, rgba(255,90,106,0.95), rgba(220,30,55,0.95))') +
                g('In Progress', 'In Prog.', 'linear-gradient(160deg, rgba(255,210,31,0.97), rgba(240,170,0,0.97))') +
                g('Stowed', 'Stowed', 'linear-gradient(160deg, rgba(170,180,196,0.95), rgba(110,120,138,0.95))') +
                g('Assigned', 'Assigned', 'linear-gradient(160deg, rgba(255,154,61,0.95), rgba(230,110,10,0.95))') +
            '</div></div>';
    }
    function ensureStatBox(row) {
        try { row.style.setProperty('align-items', 'stretch', 'important'); } catch (e) {}
        Array.from(row.children).forEach((c) => {
            if (c.id !== PANEL_ID && !c.classList.contains('tm-statbox')) c.style.setProperty('display', 'none', 'important');
        });
        let box = row.querySelector(':scope > .tm-statbox');
        if (!box) {
            box = document.createElement('div');
            row.insertBefore(box, row.firstChild);
        }
        const html = statBoxHtml();
        const tmp = document.createElement('div');
        tmp.innerHTML = html;
        const fresh = tmp.firstChild;
        if (box.getAttribute('data-tm-html') !== html) {
            box.replaceWith(fresh);
            fresh.setAttribute('data-tm-html', html);
        }
    }

    // ---------- report ----------
    const REPORT_KEY = 'irout.report.draft.v1';
    const REPORT_FIELDS = [
        { id: 'free', label: 'Free<br>Disch', name: 'Free Disch' },
        { id: 'ps', label: 'PS', name: 'PS' },
        { id: 'wip', label: 'WIP', name: 'WIP' },
        { id: 'rts', label: 'RTS', name: 'RTS' },
    ];
    function reportDraft() {
        let v = null;
        try { if (typeof GM_getValue === 'function') v = GM_getValue(REPORT_KEY, null); } catch (e) {}
        if (!v) { try { v = localStorage.getItem(REPORT_KEY); } catch (e) {} }
        try { return v ? JSON.parse(v) : null; } catch (e) { return null; }
    }
    function saveReportDraft(o) {
        const s = o ? JSON.stringify(o) : '';
        try { if (typeof GM_setValue === 'function') GM_setValue(REPORT_KEY, s); } catch (e) {}
        try { if (o) localStorage.setItem(REPORT_KEY, s); else localStorage.removeItem(REPORT_KEY); } catch (e) {}
    }
    function reportToast(msg) {
        const t = document.createElement('div');
        t.className = 'tm-report-toast';
        t.textContent = msg;
        document.body.appendChild(t);
        setTimeout(() => t.remove(), 3200);
    }
    function escHtml(x) {
        return String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function inlineStyles(src, dst) {
        const cs = getComputedStyle(src);
        let css = '';
        for (let i = 0; i < cs.length; i++) css += cs[i] + ':' + cs.getPropertyValue(cs[i]) + ';';
        dst.setAttribute('style', css);
        const sc = src.children, dc = dst.children;
        for (let i = 0; i < sc.length && i < dc.length; i++) inlineStyles(sc[i], dc[i]);
    }

    document.addEventListener('click', (e) => {
        const title = e.target.closest && e.target.closest('.tm-drvtitle');
        const stat = e.target.closest && e.target.closest('.tm-statbox');
        const box = title ? title.closest('.tm-box') : (stat && !e.target.closest('.tm-stat-mid') ? stat : null);
        if (!box || e.target.closest('#tm-zoom') || document.getElementById('tm-zoom')) return;
        const ov = document.createElement('div');
        ov.id = 'tm-zoom';
        const r = box.getBoundingClientRect();
        const sc = Math.min(2.2, (window.innerWidth * 0.92) / r.width, (window.innerHeight * 0.92) / r.height);
        const draw = () => {
            const cur = document.querySelector('.tm-statbox') === box || box.isConnected ? box : document.querySelector('.tm-drvbox');
            const clone = (cur || box).cloneNode(true);
            clone.style.width = r.width + 'px';
            clone.style.height = r.height + 'px';
            clone.style.flex = 'none';
            const down = (box.classList.contains('tm-statbox') || box.classList.contains('tm-drvbox')) ? r.height : 0;
            clone.style.transform = 'translateY(' + down + 'px) scale(' + sc + ')';
            ov.innerHTML = '';
            ov.appendChild(clone);
            clone.addEventListener('click', (ev) => {
                ev.stopPropagation();
                if (ev.target.closest('.tm-drvtitle')) return;
                if (clone.classList.contains('tm-statbox') && !ev.target.closest('.tm-stat-mid')) return;
                const path = [];
                let n = ev.target;
                while (n && n !== clone) { path.unshift(Array.from(n.parentNode.children).indexOf(n)); n = n.parentNode; }
                let orig = cur || box;
                for (const i of path) { if (!orig || !orig.children[i]) break; orig = orig.children[i]; }
                if (orig && orig !== (cur || box)) orig.click();
                setTimeout(draw, 60);
            });
        };
        draw();
        ov._close = () => ov.remove();
        ov.addEventListener('click', (ev) => { if (ev.target === ov) ov.remove(); });
        document.body.appendChild(ov);
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { const z = document.getElementById('tm-zoom'); if (z && z._close) z._close(); } });
    function reportImage(vals) {
        const hov = Array.from(document.querySelectorAll('h1,h2,h3,h4,div,span'))
            .find((e) => e.children.length === 0 && (e.textContent || '').trim() === 'Overview');
        const tbl = document.querySelector('.tm-compact-table') || document.querySelector('table');
        if (!hov || !tbl) { reportToast('Report failed: page not ready'); return; }
        let top = hov;
        while (top && !top.contains(tbl)) top = top.parentElement;
        if (!top) top = document.body;
        const wrap = document.createElement('div');
        wrap.style.cssText = 'position:fixed;left:-99999px;top:0;background:#fff;padding:8px 16px;font-family:system-ui,sans-serif;color:#16191f;';
        const clone = top.cloneNode(true);
        clone.querySelectorAll('#tm-tour,#tm-report-ov,#tm-zoom,iframe,video,canvas,script').forEach((e) => e.remove());
        wrap.appendChild(clone);
        document.body.appendChild(wrap);
        inlineStyles(top, clone);
        // Removals only AFTER inlineStyles: removing earlier shifts the
        // index pairing and gives siblings the wrong styles.
        clone.querySelectorAll('div,span,a,button').forEach((e) => {
            const t = (e.textContent || '').trim();
            if (t === 'Toggle fullscreen' || t.startsWith('This table provides an overview')) e.remove();
            else if (/^Filters:/.test(t) && e.children.length < 8 && !e.querySelector('#tm-panel,.tm-statbox,table')) e.remove();
        });
        const panelClone = clone.querySelector('#tm-panel');
        if (panelClone) {
            const srcBox = panelClone.querySelector('.tm-box');
            const rbox = srcBox ? srcBox.cloneNode(false) : document.createElement('div');
            rbox.style.flex = '1 1 0';
            rbox.style.minWidth = '0';
            rbox.style.height = 'auto';
            rbox.style.overflow = 'visible';
            const title = panelClone.querySelector('.tm-drvtitle');
            const row = panelClone.querySelector('.tm-itemrow');
            const pill = panelClone.querySelector('.tm-ipill');
            rbox.innerHTML = '<span' + (title ? ' style="' + title.getAttribute('style') + '"' : '') + '>Report</span>' +
                REPORT_FIELDS.map((f) => '<div' + (row ? ' style="' + row.getAttribute('style') + ';gap:12px;width:auto;height:auto"' : '') + '><b>' + f.name + '</b>' +
                    '<span' + (pill ? ' style="' + pill.getAttribute('style') + ';white-space:normal;overflow-wrap:anywhere;width:auto;height:auto"' : '') + '>' + escHtml(vals[f.id] || '—') + '</span></div>').join('') +
                (vals.comment ? '<div style="margin-top:6px;background:#f4f6f9;border-radius:8px;padding:6px 8px;font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere">' + escHtml(vals.comment) + '</div>' : '');
            const statClone = clone.querySelector('.tm-statbox');
            const statRow = statClone ? statClone.parentElement : null;
            const kids = [];
            if (statClone) kids.push(statClone);
            Array.from(panelClone.children).forEach((k) => kids.push(k));
            kids.push(rbox);
            // Deterministic rows, no flex-wrap guessing: 4 on top,
            // 3 below, Report stretches to the row width.
            const mkRow = (items) => {
                const r = document.createElement('div');
                r.style.cssText = 'display:flex !important;flex-wrap:nowrap !important;gap:6px !important;align-items:stretch !important;margin:0 0 6px 0 !important;';
                items.forEach((k) => {
                    k.style.setProperty('order', '0', 'important');
                    k.style.setProperty('height', 'auto', 'important');
                    k.style.setProperty('max-height', 'none', 'important');
                    if (k !== rbox) k.style.setProperty('flex', 'none', 'important');
                    r.appendChild(k);
                });
                return r;
            };
            panelClone.innerHTML = '';
            const row1 = mkRow(kids.slice(0, 4));
            const row2 = mkRow(kids.slice(4));
            panelClone.appendChild(row1);
            panelClone.appendChild(row2);
            if (statRow && statRow !== panelClone && !statRow.querySelector('#tm-panel,.tm-statbox,table')) statRow.style.setProperty('display', 'none', 'important');
            // Row 2 (and the whole image) is exactly row 1's width;
            // Report takes whatever width is left in row 2.
            const rowW = row1.scrollWidth;
            row1.style.setProperty('width', rowW + 'px', 'important');
            row2.style.setProperty('width', rowW + 'px', 'important');
            panelClone.dataset.rowW = String(rowW);
            panelClone.style.cssText += ';position:static !important;display:block !important;width:max-content !important;height:auto !important;max-height:none !important;overflow:visible !important;margin:10px 0 !important;';
            const tblClone = clone.querySelector('.tm-compact-table') || clone.querySelector('table');
            if (tblClone && tblClone.parentElement) tblClone.parentElement.insertBefore(panelClone, tblClone);
            else wrap.appendChild(panelClone);
            // inlineStyles copied fixed computed heights onto every
            // ancestor; release them so the routes table below the
            // two box rows is not clipped out of the image.
            let anc = panelClone.parentElement;
            while (anc && anc !== wrap) {
                anc.style.setProperty('height', 'auto', 'important');
                anc.style.setProperty('max-height', 'none', 'important');
                anc.style.setProperty('overflow', 'visible', 'important');
                anc = anc.parentElement;
            }
            if (tblClone) tblClone.style.setProperty('width', '100%', 'important');
            if (statRow && statRow !== panelClone && !statRow.contains(panelClone) && !(tblClone && statRow.contains(tblClone))) statRow.style.setProperty('display', 'none', 'important');
            clone.querySelectorAll('div,section').forEach((e) => {
                if (e === panelClone || e.contains(panelClone) || (tblClone && e.contains(tblClone))) return;
                const t = (e.textContent || '').trim();
                if (!t && e.getBoundingClientRect().height > 24) e.style.setProperty('display', 'none', 'important');
            });
        }
        clone.style.setProperty('height', 'auto', 'important');
        clone.style.setProperty('max-height', 'none', 'important');
        clone.style.setProperty('overflow', 'visible', 'important');
        clone.style.setProperty('width', panelClone && panelClone.dataset.rowW ? panelClone.dataset.rowW + 'px' : 'max-content', 'important');
        clone.style.setProperty('margin-top', '0', 'important');
        clone.style.setProperty('padding-top', '0', 'important');
        clone.querySelectorAll('h1,h2,h3,h4,div,span,p').forEach((e) => {
            const t = (e.textContent || '').trim();
            if (t === 'Overview' || t.startsWith('Data last updated:')) {
                e.style.setProperty('margin-top', '0', 'important');
                e.style.setProperty('margin-bottom', '2px', 'important');
                e.style.setProperty('padding-top', '0', 'important');
                e.style.setProperty('padding-bottom', '0', 'important');
            }
        });
        const brand = document.createElement('div');
        brand.textContent = 'iRout';
        brand.style.cssText = 'position:absolute;top:8px;right:18px;font-size:22px;font-weight:800;color:#172554;letter-spacing:.02em;';
        wrap.appendChild(brand);
        const foot = document.createElement('div');
        foot.style.cssText = 'margin-top:14px;font-size:13px;';
        foot.innerHTML = '<div style="display:flex;gap:20px;flex-wrap:wrap">' +
            REPORT_FIELDS.map((f) => '<span><b>' + f.name + ':</b> ' + escHtml(vals[f.id] || '—') + '</span>').join('') + '</div>' +
            (vals.comment ? '<div style="margin-top:8px;background:#f4f6f9;border-radius:8px;padding:8px 10px;white-space:pre-wrap">' + escHtml(vals.comment) + '</div>' : '');
        if (!panelClone) wrap.appendChild(foot);
        // Final layout first, measure last: changing width/position
        // after measuring is what clipped the routes before.
        wrap.style.width = 'max-content';
        if (panelClone) panelClone.style.setProperty('margin-top', '2px', 'important');
        const cloneLeft = clone.getBoundingClientRect().left;
        const partialRights = Array.from(clone.querySelectorAll('*'))
            .filter((e) => e.children.length === 0 && (e.textContent || '').trim() === 'Partial')
            .map((e) => e.getBoundingClientRect().right - cloneLeft)
            .filter((x) => x > 0 && x < 4000);
        const rowCap = panelClone && panelClone.dataset.rowW ? Number(panelClone.dataset.rowW) + 64 : 0;
        let cropW = partialRights.length ? Math.ceil(Math.max.apply(null, partialRights)) + 46 : 0;
        cropW = Math.min(4000, Math.max(rowCap, cropW));
        clone.style.setProperty('width', (cropW - 32) + 'px', 'important');
        const w = Math.max(320, cropW || Math.ceil(wrap.scrollWidth)), h = Math.ceil(wrap.scrollHeight);
        wrap.style.width = w + 'px';
        wrap.style.height = h + 'px';
        // Only now un-fix it for serialization; explicit w/h above
        // mean this cannot change the inner layout.
        wrap.style.position = 'relative';
        wrap.style.left = 'auto';
        const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '">' +
            '<foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml">' +
            new XMLSerializer().serializeToString(wrap) + '</div></foreignObject></svg>';
        const img = new Image();
        img.onload = () => {
            try {
                const canvas = document.createElement('canvas');
                const k = Math.min(2, 12000 / w, 12000 / h, Math.sqrt(60000000 / (w * h)));
                canvas.width = Math.max(1, Math.floor(w * k)); canvas.height = Math.max(1, Math.floor(h * k));
                const ctx = canvas.getContext('2d');
                ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
                ctx.scale(k, k); ctx.drawImage(img, 0, 0);
                canvas.toBlob((blob) => {
                    wrap.remove();
                    if (!blob) { reportToast('Report failed: image too large (' + w + 'x' + h + ')'); return; }
                    const done = () => { saveReportDraft(null); reportToast('Report copied to clipboard'); };
                    if (navigator.clipboard && window.ClipboardItem) {
                        navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(done).catch(() => {
                            const a = document.createElement('a');
                            a.href = URL.createObjectURL(blob); a.download = 'report.png'; a.click();
                            saveReportDraft(null); reportToast('Clipboard blocked — report downloaded');
                        });
                    } else {
                        const a = document.createElement('a');
                        a.href = URL.createObjectURL(blob); a.download = 'report.png'; a.click();
                        saveReportDraft(null); reportToast('Report downloaded');
                    }
                }, 'image/png');
            } catch (e) { wrap.remove(); reportToast('Report failed: ' + (e && e.message ? e.message : e)); }
        };
        img.onerror = () => { wrap.remove(); reportToast('Report failed: render (' + w + 'x' + h + ')'); };
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }
    function openReport() {
        if (document.getElementById('tm-report-ov')) return;
        const draft = reportDraft() || {};
        const ov = document.createElement('div');
        ov.id = 'tm-report-ov';
        const field = (f) => '<div class="tm-report-field"><label>' + f.label + '</label><input data-rf="' + f.id + '" value="' + escHtml(draft[f.id] || '') + '"></div>';
        ov.innerHTML =
            '<div class="tm-report-card" data-report-card>' +
                '<div class="tm-report-row">' + field(REPORT_FIELDS[0]) + field(REPORT_FIELDS[1]) + '</div>' +
                '<div class="tm-report-row">' + field(REPORT_FIELDS[2]) + field(REPORT_FIELDS[3]) + '</div>' +
                '<textarea class="tm-report-area" data-rf="comment" placeholder="comment">' + escHtml(draft.comment || '') + '</textarea>' +
                '<div class="tm-report-btns"><button class="tm-report-cancel" data-report-cancel>Cancel</button><button class="tm-report-go" data-report-create>Create report</button></div>' +
            '</div>' +
            '<div class="tm-report-card tm-report-ask" data-report-ask style="display:none">' +
                '<div class="tm-q">Discard or save draft?</div>' +
                '<div class="tm-report-btns"><button class="tm-report-cancel" data-report-discard>Discard</button><button class="tm-report-go" data-report-draft>Save draft</button></div>' +
            '</div>';
        document.body.appendChild(ov);
        const vals = () => {
            const o = {};
            ov.querySelectorAll('[data-rf]').forEach((el) => { o[el.getAttribute('data-rf')] = el.value; });
            return o;
        };
        const dirty = () => Object.values(vals()).some((x) => String(x).trim() !== '');
        const askClose = () => {
            if (dirty()) {
                ov.querySelector('[data-report-card]').style.display = 'none';
                ov.querySelector('[data-report-ask]').style.display = '';
            } else ov.remove();
        };
        ov.addEventListener('click', (e) => { if (e.target === ov) askClose(); });
        ov.querySelector('[data-report-cancel]').addEventListener('click', askClose);
        ov.querySelector('[data-report-discard]').addEventListener('click', () => { saveReportDraft(null); ov.remove(); });
        ov.querySelector('[data-report-draft]').addEventListener('click', () => { saveReportDraft(vals()); ov.remove(); });
        ov.querySelector('[data-report-create]').addEventListener('click', () => {
            const o = vals();
            ov.remove();
            reportImage(o);
        });
    }
    function ensureReportButton() {
        if (document.getElementById('irout-report-btn')) return;
        const info = document.getElementById('irout-info');
        if (!info) return;
        const b = document.createElement('button');
        b.id = 'irout-report-btn';
        b.title = 'Report';
        b.innerHTML = '<span class="tm-info-r">R</span><img src="' + SMILE_ORANGE + '">';
        b.addEventListener('click', openReport);
        info.insertAdjacentElement('afterend', b);
    }

    // ---------- main loop ----------
    function run() {
        captureSlips();
        captureHeld();
        const boxes = document.querySelectorAll('.html-tooltip');
        const tbl = boxes.length && boxes[0].closest ? boxes[0].closest('table') : null;
        if (tbl) tbl.classList.add('tm-compact-table');
        boxes.forEach((box) => applyOne(box));
        ensureInfoButton();
        ensureReportButton();
        renderPanel();
    }
    window.addEventListener('beforeprint', captureSlips);
    window.addEventListener('storage', () => run());

    run();
    let timer = null;
    const tmObs = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(run, 400); });
    if (document.body) tmObs.observe(document.body, { childList: true, subtree: true, characterData: true });
    else document.addEventListener('DOMContentLoaded', () => tmObs.observe(document.body, { childList: true, subtree: true, characterData: true }));
    setInterval(run, 3000);
})();
