export const ANALYTICS_CONSENT_KEY='pcbplanner:page-counts-disabled';
export type AnalyticsChoice='accepted'|'declined';
let temporaryChoice:AnalyticsChoice|undefined;
export function readAnalyticsChoice():AnalyticsChoice {if(temporaryChoice)return temporaryChoice;try{return localStorage.getItem(ANALYTICS_CONSENT_KEY)==='1'?'declined':'accepted';}catch{return temporaryChoice??'accepted';}}
export function saveAnalyticsChoice(choice:AnalyticsChoice){temporaryChoice=choice;try{localStorage.setItem(ANALYTICS_CONSENT_KEY,choice==='declined'?'1':'0');temporaryChoice=undefined;}catch{/* Respect the opt-out in memory when persistence is unavailable. */}window.dispatchEvent(new Event('pcbplanner-analytics-preference'));}
export function isAnalyticsHost(){return window.location.hostname==='www.pcbplanner.com'||window.location.hostname==='pcbplanner.com';}
export function disableAnalytics(clearCookies=false){if(!clearCookies)return;for(const name of document.cookie.split(';').map(c=>c.trim().split('=')[0]).filter(n=>/^_ga(?:_|$)|^_gid$|^_gat(?:_|$)/.test(n))){document.cookie=name+'=; Max-Age=0; Path=/; SameSite=Lax';if(window.location.hostname.endsWith('pcbplanner.com'))document.cookie=name+'=; Max-Age=0; Path=/; Domain=pcbplanner.com; SameSite=Lax';}}
