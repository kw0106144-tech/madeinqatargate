#!/usr/bin/env python3
"""Estimated sector links for the platform's RFQs and tenders whose own row names no single sector.

khaled 2026-12-13 09:48 Cairo: «اربطها تقديري» (Saudi RFQ archive), and 11:11 «حاول انجز» (finish the sector linking on the platforms).
Some rows carry no category of their own (Saudi data/oldrfq.js MIGRFQ[i][9] is absent) or only a generic one that the legacy map ties to
no sector (UAE and Qatar «المواد والمنتجات الصناعية», Saudi tenders «توريد اجهزة»), so the sector panel could not list them. This tool
reads each such row's own title (and, for an RFQ whose title names no product, the first 250 characters of its own text) and files it
under one level-1 sector of the master taxonomy by the first product word below that it finds. On the UAE platform the 36 generic RFQs
already have a per-record proposal written from their own title and text (config/master-taxonomy/master-taxonomy-v0.3.json
uae_generic_proposals); that proposal is used first.

  * Estimated only: every link is written with basis "estimated" and the page shows it as «تقديري». It is not the source's category,
    not a confirmed purchase request and not a buyer's statement.
  * A row whose title and text name no product word is left unlinked. Nothing is guessed from the place, the date or the buyer.
  * A row whose own category is mapped is never estimated (records-index.part.py uses the estimate only when the row's own category
    links to nothing).
  * Nothing is written to D1 and no RFQ or tender row is changed: the output is one JSON file per platform (CONF below), read at build
    time by records-index.part.py.

Run:  python3 tools/rfq_sector_estimate.py          (rewrite the file)
      python3 tools/rfq_sector_estimate.py --check  (fail if the file is out of date with the data files or these rules)
"""
import json, os, re, subprocess, sys

B = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
PLATFORM = re.search(r"^REC_PLATFORM = '([A-Z]+)'", open(B + 'records-index.part.py', encoding='utf-8').read(), re.M).group(1)
GEN = 'المواد والمنتجات الصناعية'
# per platform: output file; RFQ / tender categories that the legacy map ties to no sector ('' = the row has none); reviewed proposals
CONF = {
 'SA': {'out': 'tools/sa_data/rfq-sector-est.json', 'rfq': [''], 'tend': ['', 'توريد اجهزة', 'انشطه']},
 'UAE': {'out': 'tools/ae_data/rfq-sector-est.json', 'rfq': ['', GEN], 'tend': ['', GEN],
         'reviewed': 'config/master-taxonomy/master-taxonomy-v0.3.json'},
 'QA': {'out': 'tools/qa_data/rfq-sector-est.json', 'rfq': ['', GEN], 'tend': ['', GEN]},
}[PLATFORM]
OUT = B + CONF['out']
DECIDED = {'by': 'khaled (owner)', 'at': '2026-12-13T09:48:32Z', 'words': 'اربطها تقديري'}
DECIDED2 = {'by': 'khaled (owner)', 'at': '2026-12-13T11:11:32Z', 'words': 'حاول انجز'}

# ordered, first match wins: (sector, Arabic words, English words). An Arabic word matches at a word start (a leading و ب ل ف and ال
# allowed) with a short ending (ات ة ي ية ين ه ها ان); a trailing * allows any ending. An English word matches whole; a trailing *
# allows a longer word; _ is a space or a hyphen.
R = [
 ('S104', 'مصعد مصاعد سلالم_متحركة', 'elevator* escalator*'),
 ('S037', 'غسالة غسالات ثلاجة ثلاجات أجهزة_منزلية', 'washing_machine* refrigerator* fridge* dishwasher*'),
 # 13 Dec «حاول انجز»: compound words that a broader word further down would file wrongly (a drill «بمحرك», a canopy «لمواقف السيارات»)
 ('S108', 'مثقاب مثاقب', ''),
 ('S033', 'هيكل_مظلة هياكل_مظلات', ''),
 ('S052', 'إتلاف', ''),
 ('S112', 'انسكاب', 'spill*'),
 ('S106', 'ألواح_حشوات', ''),
 ('S038', 'منفاخ_هواء', ''),
 ('S033', 'مظلات_مواقف', ''),
 ('S035', 'شواحن_السيارات', 'EV_charger*'),
 ('S084', 'أجهزة_الإقفال', 'lockout*'),
 ('S013', 'ملصقات_الفينيل', ''),
 ('S101', 'إطارات_UPVC', ''),
 ('S022', 'إطارات_بأنابيب', ''),
 ('S029', 'صواميل', ''),
 ('S094', 'أدوات_تعليمية وسائل_تعليمية', ''),
 ('S007', 'بلاط_سجاد', ''),
 ('S105', 'تكييف مكيف مكيفات تبريد تهوية دكت مجاري_الهواء مجاري_هواء ناشرات_هواء', 'HVAC A/C chiller* air_condition* AHU FCU duct ducts ducting ductwork refrigerat* cooling_tower condensing'),
 ('S048', 'شمسي شمسية', 'solar photovoltaic PV'),
 ('S109', 'بطارية بطاريات', 'batter*'),
 ('S034', 'كابل كابلات كوابل أسلاك_كهرب* سلك_كهربائي موصلات', 'cable* conductor* wire_rope EPR MTW'),
 ('S103', 'إنارة إضاءة كشاف كشافات', 'LED lighting luminaire* downlight* floodlight* streetlight* lamp*'),
 ('S104', '', ''),
 ('S087', 'حساس_مستوى حساس_حرارة حساس_ضغط حساسات ناقل_ضغط ناقل_حرارة ناقلات عدادات_تدفق عدادات_المياه عدادات_مياه مرسل مرسلات أجهزة_الإرسال محلل محللات مقياس مقاييس', 'transmitter* transducer* sensor* pressure_gauge* temperature_gauge* level_gauge* gauges rosemount PLC controller* instrument* flowmeter* flow_meter* thermocouple* RTD positioner* actuator* SCADA DCS VSD VFD analy?er* 3051CD*'),
 ('S035', 'قاطع قواطع لوحة_كهرب* لوحات_كهرب* لوحات_توزيع محول محولات فيوز منصهر منظم_جهد مانعات_صواعق مانع_صواعق التأريض تأريض', 'breaker* interrupter* surge_arrest* SF6 switchgear LV_panel* MV_panel* electrical_component* wiring_device* switches starter* hours_counter* DEIF panel_board* panel_bord* distribution_board* transformer* contactor* relay* MCC busbar* bus_bar socket* fuse* terminal_block* UPS compression_terminal* terminal_lug* lug*'),
 ('S047', 'مولد مولدات وحدات_توليد', 'generator* genset* turbine*'),
 ('S106', 'دكتايل الدكتايل صمام صمامات مضخة مضخات مواسير أنابيب أنبوب فلنج فلنجات حشوات حشوة وصلة_تمدد', 'AWWA ductile_iron* valve* pump* pipe* piping fitting* flange* coupling* electrofusion elbow* gasket* HDPE UPVC hose* spool* ASCO'),
 ('S097', 'تغليف عبوات كرتون كراتين أكياس أفلام_التغليف فيلم_التغليف طبليات', 'packaging stretch_wrap* stretch_film* carton* bag* stretch_film* shrink_film* ISPM*'),
 ('S022', 'مطاط مطاطية إطارات', 'rubber tyre* tire* o-ring* seal_kit*'),
 ('S042', 'قطع_غيار محرك محركات عادم فلتر فلاتر', 'cummins caterpillar perkins deutz exhaust filter* bearing* gearbox* spare_part* piston* injector* turbocharger* radiator* hyosung HICO'),
 ('S041', 'سيارة سيارات مركبة شاحنة شاحنات حافلة حافلات صهريج صهاريج', 'vehicle* truck* pickup* tanker*'),
 ('S107', 'رافعة رافعات ونش ونشات شوكية', 'crane* hoist* forklift* lifting shackle* sling* winch* chain_block* stacker* HELI'),
 ('S039', 'حفار حفارات لودر بلدوزر', 'excavator* loader* bulldozer* grader* backhoe* compactor*'),
 ('S084', 'إطفاء مكافحة_الحريق إنذار_الحريق كاشف_غاز كواشف_غاز', 'fire_extinguish* fire_alarm* fire_fighting firefighting fire_pump* fire_suppression sprinkler* smoke_detector* H2S hydrogen_sulfide SCBA breathing_apparatus CCTV gas_detect*'),
 ('S100', 'خوذة خوذات قفاز قفازات أفرول أفرولات درع_واق حبل_نجاة', 'helmet* glove* coverall* PPE fall_protection safety_shoe* safety_boot* ballistic NIJ'),
 ('S086', 'اتصالات لاسلكي راديو ألياف_ضوئية اتصال_داخلي إنتركم', 'telecom* radio* transceiv* optical_module* antenna* fiber_optic* fibre_optic* router* VHF UHF intercom*'),
 ('S085', 'حاسب_آلي حاسوب كمبيوتر برمجيات طابعة طابعات أجهزة_نقاط_البيع', 'laptop* computer* data_center* data_centre* server* software printer*'),
 ('S020', 'مستلزمات_طبية أجهزة_طبية جراح* جروح', 'medical surgical syringe* catheter* dialysis'),
 ('S098', 'مختبر مخبري مخبرية', 'laboratory reagent* desiccant*'),
 ('S017', 'دهان دهانات طلاء إيبوكسي ايبوكسي لاصق مواد_لاصقة', 'paint* coating* epoxy adhesive* primer* sealant* DFT amipox silicone'),
 ('S102', 'عزل عازل عازلة', 'insulation insulating waterproof* rockwool glasswool knauf'),
 ('S014', 'كيماويات مواد_كيميائية حمض صودا_كاوية كلور مذيب مذيبات منخل_جزيئي', 'chemical* molecular_sieve* acid* calcium_carbonate sulphur sulfur caustic chlorine solvent* EDTA glycol* methanol'),
 ('S033', 'خزان خزانات', 'tank tanks'),
 ('S050', 'وقود ديزل زيوت زيت شحوم', 'diesel fuel* lubricant* grease oil'),
 ('S010', 'خشب أخشاب خشبية خيزران طبالي', 'wood* timber plywood pallet* bamboo dunnage'),
 ('S023', 'بلاستيك بلاستيكية بولي_إيثيلين', 'plastic* polyethylene polypropylene acrylic'),
 ('S024', 'زجاج زجاجي', 'glass'),
 ('S101', 'أبواب باب نوافذ نافذة واجهات', 'door* window* facade* shutter* curtain_wall*'),
 ('S030', 'ألومنيوم ألمنيوم الومنيوم ألومينيوم', 'alumin*'),
 ('S031', 'نحاس نحاسية نحاسي', 'copper brass bronze zinc nickel titanium'),
 ('S033', 'هيكل_معدني درج_معدني هياكل_معدنية سقالات مظلة مظلات', 'steel_structure* structural_steel grating* handrail* scaffold* shelter*'),
 ('S029', 'حديد صلب ستانلس', 'steel stainless rebar* galvani?ed binding_wire API_5L bolt* nut fastener* stud studs'),
 ('S028', 'خرسانة خرساني خرسانية بلوك طوب', 'concrete precast manhole* interlock*'),
 ('S026', 'أسمنت اسمنت ميكروسيليكا', 'cement* microsilica silica_fume'),
 ('S027', 'ركام رمل رمال بحص جبس صخور جير', 'aggregate* sand gravel gypsum limestone armour_rock*'),
 ('S025', 'سيراميك بورسلين بلاط', 'ceramic* porcelain tile*'),
 ('S011', 'أثاث كراسي كرسي طاولات خزائن رفوف', 'furniture chair* desk* cabinet* locker* shelving'),
 ('S108', 'أداة أدوات مفاتيح_ربط لحام مشبك مشابك', 'tool* wrench* drill* spanner* torque grinder* welding clamp* NICHIFU'),
 ('S038', 'آلات ماكينة ماكينات ضاغط ضواغط منفاخ', 'machine* machinery air_receiver* exchanger* pressure_vessel* compressor* blower* mixer* conveyor* boiler* heat_exchanger* motor*'),
 ('S053', 'إنشاء_مبنى', 'design_&_construction design_and_construction'),
 ('S051', 'تحلية مياه_الشرب معالجة_المياه', 'desalination RO_membrane* wastewater sewage'),
 ('S007', 'أقمشة قماش منسوجات خيوط', 'fabric fabrics textile* yarn* geotextile* tarpaulin*'),
 ('S008', 'ملابس زي_موحد', 'uniform uniforms garment*'),
 ('S004', 'مواد_غذائية أغذية', 'food*'),
 ('S018', 'منظفات معقمات تعقيم', 'detergent* disinfect* SLES texapon surfactant* sanitiz* soap*'),
 ('S099', 'قرطاسية أدوات_مكتبية تونر حاويات_الأرشفة', 'stationery toner*'),
 ('S001', 'بذور شتلات خليط_الزراعة', 'seed seeds seedling*'),
 ('S012', 'ورق_تسجيل ورق_طباعة مناديل_ورقية', 'paper'),
 ('S044', 'سفن بحرية', 'marine vessel* ship* boat*'),
 ('S036', 'إلكترون* دوائر_مطبوعة', 'electronic* PCB circuit_board* semiconductor* capacitor* resistor*'),
]


AR = '\u0621-\u064A'


def _comp(ar, en):
    parts = []
    for t in ar.split():
        if t.endswith('*'):
            parts.append('(?<![%s])(?:و|ب|ل|ف)?(?:ال)?%s' % (AR, re.escape(t[:-1]).replace('_', r'\s+')))
        else:
            parts.append('(?<![%s])(?:و|ب|ل|ف)?(?:ال)?%s(?:ات|ة|ي|ية|ين|ه|ها|ان)?(?![%s])' % (AR, re.escape(t).replace('_', r'\s+'), AR))
    for t in en.split():
        star = t.endswith('*'); t = t.rstrip('*')
        p = re.escape(t).replace('_', r'[\s-]*').replace(r'\?', '.')
        parts.append(r'(?<![A-Za-z0-9])%s%s' % (p, r'[A-Za-z]*' if star else r'(?![A-Za-z])'))
    return re.compile('|'.join(parts), re.I) if parts else None


RULES = [(s, c) for s, c in ((s, _comp(a, e)) for s, a, e in R) if c]


def classify(text):
    for s, c in RULES:
        m = c.search(text or '')
        if m: return s, re.sub(r'\s+', ' ', m.group(0)).strip()
    return None, None


def rows():
    """(RFQ rows, tender rows) as [ref, title, text, own category]"""
    js = ("var vm=require('vm'),fs=require('fs'),c={};c.window=c;c.MIG={};vm.createContext(c);"
          "['oldrfq','oldtend'].forEach(function(f){var p=process.argv[1]+'data/'+f+'.js';if(fs.existsSync(p))vm.runInContext(fs.readFileSync(p,'utf8'),c)});"
          "process.stdout.write(JSON.stringify([(c.MIGRFQ||[]).map(function(x){return [x[0],x[2]||'',x[3]||'',x[9]||'']}),"
          "(c.MIGTEND||[]).map(function(x){return [x[0],x[3]||'','',x[6]||'']})]))")
    r = subprocess.run(['node', '-e', js, B], capture_output=True, text=True)
    if r.returncode: raise SystemExit('reading data/oldrfq.js / data/oldtend.js failed:\n' + r.stderr[-1500:])
    return json.loads(r.stdout)


def reviewed():
    """UAE: the per-record proposals for the generic RFQs, written from each record's own title and text (rfq_id → sector)"""
    f = CONF.get('reviewed')
    if not f: return {}
    out = {}
    for x in json.load(open(B + f, encoding='utf-8')).get('uae_generic_proposals', []):
        if x.get('rfq_id') and re.match(r'^S\d{3}$', x.get('proposed_sector') or ''): out[str(x['rfq_id'])] = x['proposed_sector']
    return out


def build():
    rfq, tend = rows()
    rv = reviewed()
    out, n = {}, {'title': 0, 'body': 0, 'reviewed': 0, 'none': 0}
    for ref, title, body, cat in rfq:
        if cat not in CONF['rfq']: continue
        if str(ref) in rv: out[str(ref)] = [rv[str(ref)], 'مقترح مراجَع', 'reviewed']; n['reviewed'] += 1; continue
        s, k = classify(title); basis = 'title'
        if not s: s, k = classify(body[:250]); basis = 'body'
        if not s: n['none'] += 1; continue
        out[str(ref)] = [s, k, basis]; n[basis] += 1
    tout, tn = {}, {'title': 0, 'none': 0}
    seen = {}
    for x in tend: seen[str(x[0])] = seen.get(str(x[0]), 0) + 1
    for ref, title, body, cat in tend:
        if cat not in CONF['tend'] or not ref: continue
        if seen[str(ref)] > 1: tn['none'] += 1; continue  # the same reference on more than one tender: the link could land on the wrong one
        s, k = classify(title)
        if not s: tn['none'] += 1; continue
        tout[str(ref)] = [s, k, 'title']; tn['title'] += 1
    return {'v': 2, 'basis': 'estimated', 'label_ar': 'تقديري', 'decided': DECIDED, 'decided_tenders': DECIDED2,
            'source': 'data/oldrfq.js MIGRFQ, data/oldtend.js MIGTEND', 'counts': n, 'rows': out, 'tend_counts': tn, 'tend': tout}


if __name__ == '__main__':
    body = json.dumps(build(), ensure_ascii=False, indent=0, sort_keys=True) + '\n'
    if '--check' in sys.argv:
        old = open(OUT, encoding='utf-8').read() if os.path.exists(OUT) else ''
        if old != body: raise SystemExit(CONF['out'] + ' is out of date: run python3 tools/rfq_sector_estimate.py')
        print('rfq-sector-est.json up to date'); sys.exit(0)
    open(OUT, 'w', encoding='utf-8').write(body)
    b = json.loads(body); print('wrote', OUT, b['counts'], 'tenders', b['tend_counts'])
