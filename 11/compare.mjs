import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
// Денежные суммы в млн руб. Год 0 - запуск. Нагрузка и цены из сводного расчёта ПР-6.
// Сравнительная ветка SAP сохраняет имеющиеся лицензии, оборудование и адаптер общие.
// Параметр share определяет долю платежа SAP одного склада. После перехода оплата EWM прекращается.
const result=(function compare(){
const fn=({H=5,mode="grow",shock=0,market=.05,g2=market,passing=1,discount=0.2591,yearly=.07,ren=true,renew=.8302771639344263,priceDiscount=true,profit=true,capshare=1,later=0,lostmargin=0,riskfactor=.245,sap=0,delay=0,own=1,firm=true,allow=1}={})=>{
 const roll=(fee)=>[360,300,240,240,240].map((a,i)=>a*fee*1.07**i)
 let bills=[2.0862574721311475,1.9358198951803278,1.7828124878429507,1.9076093619919575,2.0411420173313946], service = roll(.0042),periods=Array.from({length:H},(_,i)=>i+1)
 const netprice=192500/1.22,t0=110000
 const init=7.9619354131147545-(priceDiscount?.3108+.17041967213114756*1.015:0), risk=(7.877901639344262-(priceDiscount?.3108+.17041967213114756:0))*.12*riskfactor
 const full=[(profit?27.5:25)*netprice*.8/1e6,(profit?55:50)*netprice*.15/1e6,profit?.330:.220,.011]
 const sum=xs=>xs.reduce((a,b)=>a+b,0),projectStart=init+risk
 let vol=0, benefits=0,costs=projectStart,cum=-projectStart,dpp=0,spp=0,reg=-projectStart,totalcomp=[0,0,0,0],ton=0,cf=[-projectStart],list=[]
 for(let t of periods){
 let demand=t0*(1+market)**Math.min(5,t)*(1+g2)**Math.max(0,t-5)
 let step=[312,316,320][Math.min(Math.max(t-1-delay,0),2)]
 let cap=({fixed:t0,grow:t0*step/312,all:365*step,top:365*320,uncap:Infinity,extra:t>=6?365*360:365*step,eco:t0*(t>=2?320:312)/312,plus:t0*320/312,cross:t0*step/312*(t>=6?1.05:1),prog:Math.min(t0*(1.03)**t,116800)})[mode]
 let q=own*Math.min(cap,demand)
 let ratio=(q/t0-1)*passing+1,coeff=[.8,.95,1][Math.min(t-1,2)],index=(1+yearly)**(t-1),factor=(1+discount)**(-t)
 let profits=full.map((n,i)=>n*(i<=1 ? (1+(ratio-1)*capshare):ratio)*coeff*index*(1-shock)*allow)
 const extra=ren&&t===6?renew*index:0
 let out=(t<=5?bills[t-1]-(priceDiscount?.1:0)*service[t-1]:((bills[4]-service[4]*later)*(1+yearly)**(t-5)))+extra+sap*index
 let inc=sum(profits),net=inc-out;
 cf.push(net)
 if(!dpp&&cum+net*factor>=0)dpp=t-1-cum/(net*factor)
 if(!spp&&reg+net>=0)spp=t-1-reg/net
 reg+=net;cum+=net*factor;benefits+=inc*factor;costs+=out*factor;ton+=q;vol+=q*coeff;totalcomp=profits.map((s,i)=>s+totalcomp[i]);
 list.push({t,demand,q,index,coeff,inc,out,net,cum,extra,vol,real:inc/index})
 }
 let lo=-.1,hi=3;for(let i=0;i<90;i++){let mid=(lo+hi)/2;let np=sum(cf.map((n,j)=>n/(1+mid)**j));if(np>0)lo=mid;else hi=mid}
 return {list,start:projectStart,init,risk,H,mode,cum,dpp,spp,reg,irr:lo,pi:benefits/costs,benefits,costs,nom:sum(totalcomp),totalcomp,ton,mass:vol/t0,save:vol/t0*27.5,sec:vol/t0*55,wait:vol/t0*165,reduced:vol/t0*1.1,cut:cum/benefits,eps12:cum-.12*benefits,renew:list[5]?.extra||0,last:list[H-1],first:list[0]}
}, model=fn({H:10}), base=fn({H:10,profit:false,priceDiscount:false}), one=fn({H:5}),fast=[1,1.1,1.265,1.518,1.8975],launch=model.init-.8402-(5.544-1.284)*.95,risks=(7.877901639344262-.17041967213114756-.8402-5.544+1.284-(1.284+.672)*.05)*.12*(.5*.30+.2*.10), costs=model.list.map((x,j)=>x.out-.4018574721311475*x.index-x.extra);
function sap(rate=.252,ramp=true,share=1){
let cum=-launch-risks,pv=0
return model.list.map((x,j)=>{
let s=rate*12*(ramp?(fast[j]??fast[4]*1.07**(j-4)):x.index)*share,e=s+.4018574721311475*x.index+x.extra;
cum+=(x.inc-e)/1.2591**x.t;pv+=s/1.2591**x.t
return {t:x.t,s,e,cum,pv}
})}
const arr=sap(),premium=sap(.4788),flat=sap(.252,false),share=sap(.252,true,.5)
let pack=(j)=>{let m=model.list[j],b=base.list[j],s=arr[j]
return {t:j+1,q:m.q,one:m.cum,base:b.cum,service:costs[j],sap:s.cum,sapMin:s.s,max:premium[j].cum,flat:flat[j].cum,share50:share[j].cum,pvS:s.pv,band:1-(m.cum-s.cum)/s.pv,remaining:m.cum/s.pv,breakEven:(s.pv-(m.cum-s.cum))/.012/(s.pv/3.024),oper:m.out,benefit:m.inc}}
return {launch,risks,init:model.init,risk:model.risk,goal:one.benefits,costs:one.costs,all:model.list.map((x,j)=>pack(j)),fives:pack(4),tens:pack(9),margin:one.cum/one.benefits,minimal:5.114053278688525*(1-one.cum/one.benefits),tons:27.5-one.cum/(.8829226114624/2.5),pers:[27.5*.8,55*.15].map(x=>x*192500/1.22*320/312/1e6).concat([.33*320/312,.011*320/312])}
})()
assert(Math.abs(result.fives.one-1.791267754669233)<1e-8)
assert(Math.abs(result.tens.one-6.311853991504277)<1e-8)
const multiplier=result.goal/5.114053278688525
result.withoutFreight=result.fives.one-.341*multiplier
result.stress12=result.fives.one-.12*result.goal
result.terminalBenefits=result.pers.reduce((a,b)=>a+b,0)
result.annualEffectAtCapacityRequired=result.minimal*320/312
result.withoutUpgradesAndWithDiscounts=result.fives.one-((2.5*.80+5*.15)*192500/1.22/1e6+.110)*multiplier

// Приложение. Показатели ПР-6 для 1С, срок в годах с запуска, суммы в млн рублей.
// MIRR по строкам 34-37 использует все приведённые затраты и все выгоды на конец срока.
function performance(n){
  const a=result.all.slice(0,n),rate=.2591,cap=result.init+result.risk
  const sum=xs=>xs.reduce((x,y)=>x+y,0)
  const pvIn=sum(a.map(x=>x.benefit/(1+rate)**x.t))
  const pvOut=cap+sum(a.map(x=>x.oper/(1+rate)**x.t))
  const fvIn=sum(a.map(x=>x.benefit*(1.13)**(n-x.t)))
  const payments=[-cap,...a.map(x=>x.benefit-x.oper)]
  function payback(r){
    let c=payments[0]
    for(let i=1;i<payments.length;i++){
      const v=payments[i]/(1+r)**i
      if(c+v>=0)return i-1-c/v
      c+=v
    }
    return null
  }
  const npv=r=>sum(payments.map((x,j)=>x/(1+r)**j))
  let l=0,h=2
  for(let i=0;i<80;i++){let m=(l+h)/2;if(npv(m)>0)l=m;else h=m}
  assert(Math.abs(npv(rate)-a.at(-1).one)<1e-8)
  return {years:n,pvIn,pvOut,fvIn,NPV:pvIn-pvOut,PI:pvIn/pvOut,PPS:payback(0),PPd:payback(rate),IRR:l,MIRR:(fvIn/pvOut)**(1/n)-1}
}
result.performance=[performance(5),performance(10)]
writeFileSync('economics.json',JSON.stringify(result,null,2))
console.log(result.terminalBenefits,result.annualEffectAtCapacityRequired,result.withoutUpgradesAndWithDiscounts)
