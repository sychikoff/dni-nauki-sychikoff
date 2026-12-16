const {chromium}=require('playwright'),path=require('path'),fs=require('fs'),assert=require('assert'),{pathToFileURL}=require('url');
(async()=>{
 const b=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--disable-background-networking','--disable-extensions']})
 try{
 const p=await b.newPage({viewport:{width:1080,height:900},deviceScaleFactor:1.75});
 await p.route('http**://**/*',r=>r.abort())
 const records=[], errors=[],external=[]
 p.on('pageerror',e=>errors.push(String(e)))
 p.on('request',req=>{if(/^https?:/.test(req.url()))external.push(req.url())})
 console.log("Edge",b.version(),"Node",process.version,"Playwright",require("playwright/package.json").version)
 
 function test(test,expect,condition){assert(condition,test);records.push([test,expect,'Пройден'])}
 const screenshot=async name=>{await p.locator('body').screenshot({path:path.resolve(__dirname,name+'.png')})}
 await p.goto(pathToFileURL(path.resolve(__dirname,'Стенд ОТК.html')).href)
 await p.locator('h3').first().waitFor({timeout:3000})
 test('A10 без решения','Продолжение недоступно',await p.isDisabled('#save'))
 await p.check('[value=edit]');await p.check('[value=yes]')
 test('A10 исправление без причины','Продолжение недоступно',await p.isDisabled('#save'))
 await p.fill('#note','Нижняя граница 24,5 кг. Разница 0,1 кг. Сверить тару и повторить взвешивание.')
 await screenshot('screen')
 await p.click('#save')
 test('A11 осмотр назначен','Требуется акт',await p.isVisible('#act'))
 await p.check('#confirm')
 test('A12 нет акта','Допуск недоступен',await p.isDisabled('#allow'))
 await p.check('#act')
 test('A12 акт положительный и основания подтверждены','Можно выбрать допуск',await p.isEnabled('#allow'))
 await p.check('#lock')
 test('A12 карантин при положительном акте','Допуск недоступен, блокировка доступна',await p.isDisabled('#allow')&&await p.isEnabled('#hold'))
 await p.locator('#gate').screenshot({path:path.resolve(__dirname,'hold.png')})
 await p.click('#hold')
 test('A12 блокировка','Отображён запрет размещения',(await p.innerText('#gate')).includes('заблокировано'))
 await p.selectOption('#case','A9-14')
 await p.check('[value=manual]');await p.fill('#note','Проверить тип тары по документу партии.');await p.check('[value=no]');await p.click('#save')
 test('A10 ручная проверка без осмотра','Сохранено отдельное решение о проверке, разрешение требует подтверждения',await p.isDisabled('#allow')&&!(await p.isVisible('#act')))
 await p.check('#confirm');await p.click('#allow')
 test('A12 явное подтверждение','Отображено разрешение по решению оператора',(await p.innerText('#gate')).includes('Разрешено'))
 await p.click('#stats')
 await screenshot('stats')
 const s=await p.innerText('#display')
 test('Сводка поиска','29 из 30',s.includes('29 из 30'))
 const output=await p.evaluate(()=>cases.map(v=>[v.id,v.found.join(' ')]))
 const reference=fs.readFileSync(path.resolve(__dirname,'Оценка','Результаты поиска.csv'),'utf8').trim().split(/\r?\n/).slice(1).map(row=>{let fields=row.split(';');return [fields[0],fields[3]]})
 assert.equal(reference.length,30);assert.deepStrictEqual(output,reference)
 console.log("Python = JS",output.length,'of 30')
 await p.click('#own')
 const inputOutput=[]
 for(let phrase of ['большой мягкий контейнер, без деревянного основания','биг-бэг без поддона','заменафиктивногослова']) {
  await p.fill('#phrase',phrase);await p.click('#searchBtn')
  let a=await p.innerText('#hits');inputOutput.push([phrase,a])
 }
 assert(inputOutput[1][1].includes('T8'));assert.equal(inputOutput[2][1],'Совпадений нет.')
 assert.deepStrictEqual(errors,[]);assert.deepStrictEqual(external,[])
 console.log("Free search",inputOutput.map(x=>[x[0],x[1].slice(0,48)]))
 console.log('External HTTP requests',external.length)
 fs.writeFileSync(path.resolve(__dirname,'Проверки формы.csv'),'\uFEFF'+[['Условие','Ожидаемое поведение','Статус'],...records].map(x=>x.join(';')).join('\r\n'),'utf8')
 console.log(records.length,'tests')
 fs.writeFileSync(path.resolve(__dirname,'Проверка стенда.txt'), 'Браузер Microsoft Edge '+b.version()+'. Playwright '+require("playwright/package.json").version+'.\nЛокальный файл. Внешних запросов HTTP при испытании '+external.length+'.\nСовпадение порядка фрагментов с расчётом Python '+output.length+' из 30.\n\nСвободный ввод\n'+inputOutput.map(pair=>pair.join('\n')).join('\n\n'),'utf8')
 } finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)})
