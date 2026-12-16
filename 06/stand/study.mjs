import {simulate} from './decision_matrix_p25.mjs'
import {writeFileSync} from 'node:fs'
let rows=[]
for(let n of [300,310,320,325,330,335,340])for(const [stage,reg,putaway,close] of [['AS-IS',null,255,180],['Пост 90',90,255,180],['Базовый пост',60,255,180],['Пост и сверка',60,255,60],['Быстрый пост и сверка',30,255,60],['Полный',30,175,60]]){
  let r=simulate({feed:2,store:1,flex:0,robots:0,contour:reg?'IoT':'SAP'},n,241126,{lastStart:83100,dailyStats:true,documentDesk:false,manualTimes:{...(reg?{digitalRegistration:reg}:{passport:250}),putaway,close},fullQuality:true});
  const dur=x=>{let sec=Math.round(x*60);return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}
  let same=r.days.reduce((s,x)=>s+x.onTime,0)
  rows.push({load:n,stage,reg,putaway,close,groups:r.groups,checks:r.checks,mean:dur(r.mean),p95:dur(r.p95),over60:r.over60,same,miss:r.groups-same,backlog:[r.openedStart,r.openedMid,r.openedEnd],stable:r.stable})
  if ((n===320||n>=325&&!['Пост 90','Быстрый пост и сверка','Пост и сверка'].includes(stage)))console.log(n,stage,dur(r.mean),dur(r.p95),r.over60,r.groups-same,r.openedStart,r.openedEnd,r.stable)
}
writeFileSync('study.json',JSON.stringify(rows,null,2))
const titles=['Паллет в сутки','Сценарий','Регистрация, с','Размещение, с','Закрытие, с','Поставок','Проверок ОТК','Среднее, мин:с','P95, мин:с','Дольше часа','В свои сутки','Позже полуночи','Очередь на 1,16,31 день','Устойчивая очередь']
writeFileSync('study.csv','\uFEFF'+[titles,...rows.map(o=>Object.values(o))].map(s=>s.map(x=>'"'+String(x??'по формуле')+'"').join(';')).join('\r\n'))
