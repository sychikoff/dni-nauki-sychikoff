function newReceipt(){
 const records=new Map(),log=new Map();
 let closed=false;
 function apply(key,kind,pallet,code='',delay=0){
  const token=JSON.stringify([kind,pallet,code,delay]);
  if(log.has(key))return log.get(key)===token?'Повтор без записи':'Конфликт номера события';
  log.set(key,token);
  if(closed)return 'Поставка закрыта';
  if(kind==='close'){
   if(records.size!==5||[...records.values()].some(x=>x.state!=='Размещена'))return 'Закрытие запрещено';
   closed=true;return 'Поставка закрыта';
  }
  if(!Number.isInteger(pallet)||pallet<1||pallet>5)return 'Чужая паллета';
  let item=records.get(pallet);
  if(kind==='scan'){
   if(delay>60)return 'Проверить вручную';
   if(item)return 'Паллета уже есть';
   item={id:pallet,cell:'A-0'+pallet,state:'Ожидает ОТК'};records.set(pallet,item);return 'Ожидает ОТК';
  }
  if(!item)return 'Нет регистрации';
  if(kind==='qc'){
   if(item.state!=='Ожидает ОТК')return 'Повторное решение запрещено';
   item.state=code==='OK'?'Допущена':'Карантин';
   return item.state;
  }
  if(kind==='put'){
   if(item.state==='Размещена')return 'Уже размещена';
   if(item.state!=='Допущена')return 'Нет допуска ОТК';
   if(code!==item.cell)return 'Другой адрес';
   item.state='Размещена';return item.state;
  }
  return 'Тип не поддержан';
 }
 function history(){return Array.from({length:5},(_,i)=>records.get(i+1)||{id:i+1,state:'План',cell:'A-0'+(i+1)})}
 return {apply,history,count:()=>history().filter(x=>x.state==='Размещена').length,closed:()=>closed};
}
const seq=[
 [['01','scan',1],'Ожидает ОТК','Пост прочитал код П-01'],
 [['02','put',1,'A-01'],'Нет допуска ОТК','Водитель начал размещение до контроля'],
 [['03','qc',1,'OK'],'Допущена','ОТК подтвердил качество'],
 [['04','put',1,'A-02'],'Другой адрес','ТСД считал ячейку A-02 вместо A-01'],
 [['05','put',1,'A-01'],'Размещена','ТСД подтвердил правильный адрес A-01'],
 [['05','put',1,'A-01'],'Повтор без записи','Адаптер снова прислал событие 05'],
 [['06','close',0],'Закрытие запрещено','Попытка закрыть поставку с одной паллетой из пяти']
];
function cases(){
 function result(steps){let m=newReceipt();let last;for(let args of steps)last=m.apply(...args);return [last,m.count(),m.closed()]}
 let all=Array.from({length:5},(_,i)=>[['s'+i,'scan',i+1],['q'+i,'qc',i+1,'OK'],['p'+i,'put',i+1,'A-0'+(i+1)]]).flat();
 let checks=[
 ['Штатное закрытие',all.concat([['end','close',0]]),'Поставка закрыта',5,true],
 ['До ОТК',seq.slice(0,2).map(x=>x[0]),'Нет допуска ОТК',0,false],
 ['Чужая ячейка',seq.slice(0,4).map(x=>x[0]),'Другой адрес',0,false],
 ['Дубль события',seq.slice(0,6).map(x=>x[0]),'Повтор без записи',1,false],
 ['Неполная поставка',seq.map(x=>x[0]),'Закрытие запрещено',1,false],
 ['Карантин',[['s','scan',1],['q','qc',1,'HOLD'],['p','put',1,'A-01']],'Нет допуска ОТК',0,false],
 ['Устаревшие данные',[['s','scan',1,'',61]],'Проверить вручную',0,false],
 ['Повтор с другим адресом',all.slice(0,3).concat([['p0','put',1,'A-03']]),'Конфликт номера события',1,false]
 ];
 return checks.map(([name,steps,msg,n,end])=>{let r=result(steps);return {name,expected:msg,actual:r[0],count:r[1],pass:r[0]===msg&&r[1]===n&&r[2]===end}})
}
import {writeFileSync} from 'node:fs';let r=cases();if(r.some(x=>!x.pass))throw Error('test');console.table(r);writeFileSync('checks.json',JSON.stringify(r,null,2))
