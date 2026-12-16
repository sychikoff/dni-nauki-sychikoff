"""Дополнительный опыт к разделу 7. Зависимостей, кроме стандартной библиотеки Python, нет."""
import sys, csv, json
from pathlib import Path
from statistics import mean
from math import ceil
from decimal import Decimal as D
sys.dont_write_bytecode=True
here=Path(__file__).resolve().parent
folder=here if (here/'src/sim.py').exists() else here.parents[1]/'ИКР_БЦ/НИР_5'
sys.path.insert(0,str(folder/'src'))
from sim import simulate, DATA, HORIZON, SERVICE
gate=json.loads((DATA/'gate.json').read_text(encoding='utf-8'))['gate_s']
assert gate==33068 and HORIZON==810000 and sum(SERVICE[i-1] for i in [10,11,13])==4761
def ru(x):
    return str(x).replace('.',',')
def export(name, rows):
    with (here/name).open('w',encoding='utf-8-sig',newline='') as fh:
        writer=csv.writer(fh,delimiter=';')
        writer.writerows([ru(x) for x in row] for row in rows)
amount=D(110000)-24*20
financial=[['Средняя цена с НДС, руб./т','Списания, доля','Уценка, доля','Потери от списаний, руб.','Потери от уценки, руб.','Ожидаемые потери, руб.','Разность к исходным долям, руб.']]
for gross in (D('192500'),D(213000+220900)/2):
    price=gross/D('1.22')
    print('Цена без НДС',price)
    for w,u in [(D('0.001'),D('0.002')),(D('0.0008'),D('0.0015'))]:
        loss_w=amount*price*D('0.8')*w
        loss_u=amount*price*D('0.15')*u
        total=loss_w+loss_u
        if w==D('0.001'):before=total
        row=[gross,w,u,*[round(x,2) for x in (loss_w,loss_u,total,before-total)]]
        print([str(x) for x in row])
        financial.append(row)
    if gross==192500: assert round(before-total,2)==D('4060992.62')
export('Потери.csv',financial)
detail=[['Заявки','Водители','Начальное значение генератора','Осмотры','Среднее время, ч','Открыто к часу 225','Всего завершено']]
summary=[['Заявки','Водители','Среднее время, ч','95-й процентиль средних, ч','Прогонов с незакрытыми заданиями на конец периода','Доля прогонов с незакрытыми заданиями','Среднее число открытых заданий на конец','Худший остаток, заданий','Среднее время более 24 ч, прогонов']]
for jobs in [120,140,155]:
    match={}
    for drivers in (1,2):
        durations=[];left=[]
        for seed in range(700000,700500):
            result,_,visits=simulate((jobs,1,1,drivers,30),seed,gate)
            assert result['completed']==jobs and visits[14]==jobs
            if drivers==1:match[seed]=result['inspected']
            assert match[seed]==result['inspected']
            left.append(jobs-result['closed_225h'])
            durations.append(result['duration_h'])
            detail.append([jobs,drivers,seed,result['inspected'],round(durations[-1],8),left[-1],result['completed']])
        count=sum(x>0 for x in left)
        row=[jobs,drivers,round(mean(durations),4),round(sorted(durations)[ceil(.95*len(durations))-1],4),count,count/len(left),mean(left),max(left),sum(t>24 for t in durations)]
        print(row)
        summary.append(row)
export('Итоги.csv',summary)
export('Прогоны.csv',detail)
