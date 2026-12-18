import{r as n,j as e}from"./index-BWNtPv9p.js";/**
 * @license lucide-react v0.294.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */var b={xmlns:"http://www.w3.org/2000/svg",width:24,height:24,viewBox:"0 0 24 24",fill:"none",stroke:"currentColor",strokeWidth:2,strokeLinecap:"round",strokeLinejoin:"round"};/**
 * @license lucide-react v0.294.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const p=r=>r.replace(/([a-z0-9])([A-Z])/g,"$1-$2").toLowerCase().trim(),t=(r,c)=>{const s=n.forwardRef(({color:o="currentColor",size:a=24,strokeWidth:i=2,absoluteStrokeWidth:d,className:m="",children:l,...h},x)=>n.createElement("svg",{ref:x,...b,width:a,height:a,stroke:o,strokeWidth:d?Number(i)*24/Number(a):i,className:["lucide",`lucide-${p(r)}`,m].join(" "),...h},[...c.map(([u,k])=>n.createElement(u,k)),...Array.isArray(l)?l:[l]]));return s.displayName=`${r}`,s};/**
 * @license lucide-react v0.294.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const y=t("AlertTriangle",[["path",{d:"m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z",key:"c3ski4"}],["path",{d:"M12 9v4",key:"juzpu7"}],["path",{d:"M12 17h.01",key:"p32p05"}]]);/**
 * @license lucide-react v0.294.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const f=t("CheckCircle2",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["path",{d:"m9 12 2 2 4-4",key:"dzmm74"}]]);/**
 * @license lucide-react v0.294.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const g=t("Info",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["path",{d:"M12 16v-4",key:"1dtifu"}],["path",{d:"M12 8h.01",key:"e9boi3"}]]);/**
 * @license lucide-react v0.294.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const C=t("User",[["path",{d:"M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2",key:"975kel"}],["circle",{cx:"12",cy:"7",r:"4",key:"17ys0d"}]]);/**
 * @license lucide-react v0.294.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const w=t("XCircle",[["circle",{cx:"12",cy:"12",r:"10",key:"1mglay"}],["path",{d:"m15 9-6 6",key:"1uzhvr"}],["path",{d:"m9 9 6 6",key:"z0biqf"}]]);/**
 * @license lucide-react v0.294.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const j=t("X",[["path",{d:"M18 6 6 18",key:"1bl5f8"}],["path",{d:"m6 6 12 12",key:"d8bk6v"}]]),N=({message:r,type:c="success",onClose:s})=>{if(!r)return null;const o={success:"bg-emerald-50 text-emerald-900 border-emerald-200",error:"bg-rose-50 text-rose-900 border-rose-200",warning:"bg-amber-50 text-amber-900 border-amber-200",info:"bg-blue-50 text-blue-900 border-blue-200"},a={success:e.jsx(f,{className:"w-5 h-5 text-emerald-600 flex-shrink-0"}),error:e.jsx(w,{className:"w-5 h-5 text-rose-600 flex-shrink-0"}),warning:e.jsx(y,{className:"w-5 h-5 text-amber-600 flex-shrink-0"}),info:e.jsx(g,{className:"w-5 h-5 text-blue-600 flex-shrink-0"})};return e.jsx("div",{className:"fixed bottom-6 right-6 z-50 max-w-md animate-bounce-short",children:e.jsxs("div",{className:`flex items-start gap-3 p-4 rounded-xl border shadow-lg ${o[c]||o.info}`,children:[a[c],e.jsx("div",{className:"flex-1 text-sm font-medium leading-snug",children:r}),s&&e.jsx("button",{onClick:s,className:"text-aura-400 hover:text-aura-700 p-0.5 transition-colors",children:e.jsx(j,{className:"w-4 h-4"})})]})})};export{y as A,f as C,N as T,C as U,w as X,j as a,t as c};
