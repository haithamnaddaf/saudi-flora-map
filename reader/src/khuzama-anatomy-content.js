// General organ definitions use botany teaching references. The specimen-specific
// notes and the sections of its winged fruit follow the original species plates.
import { sidrSources as anatomyReferences } from './sidr-content.js'

const plate = 'https://archive.bsbi.org/Journal_of_Botany_1939.pdf#page='
export const khuzamaSources = {
  siwar: {
    label: 'معجم سوار للنباتات والأزهار · خزامى',
    url: 'https://siwar.ksaa.gov.sa/dicts/nabat-test/entry/?id=f4fed0ca-96e4-4b9c-9474-e6e94f619a1a',
  },
  saudi: {
    label: 'مكتبة الملك عبد العزيز العامة · موسوعة المملكة العربية السعودية، الخزامى',
    url: 'https://saudiency.kapl.org.sa/Loader.aspx?BookID=53&PID=18&TOCID=6&pageid=20',
  },
  specimen: {
    label: 'جامعة بغداد · صور الأعضاء والثمار والبذرة، الشكل ١',
    url: 'https://jcoagri.uobaghdad.edu.iq/index.php/intro/article/download/851/649/1581#page=3',
  },
  anatomy: {
    label: 'جامعة بغداد · مقاطع مجهرية للساق والورقة والجذر',
    url: 'https://jcoagri.uobaghdad.edu.iq/index.php/intro/article/download/851/649/1581#page=4',
  },
  typeFlower: { label: 'وصف تورِل الأصلي · مقطع الزهرة والأسدية والغدد، الشكل ١', url: plate + '65' },
  typeFruit: { label: 'وصف تورِل الأصلي · مقطعا الثمرة والبذرة، الشكل ٢', url: plate + '66' },
  ksu: anatomyReferences.ksu,
  ksuRoot: anatomyReferences.ksuRoot,
  ksuLeaf: anatomyReferences.ksuLeaf,
  ksuFlower: anatomyReferences.ksuFlower,
  ksuNectar: anatomyReferences.ksuNectar,
  ksuSeed: anatomyReferences.ksuSeed,
  stems: anatomyReferences.stems,
  leaves: anatomyReferences.leaves,
  flowers: anatomyReferences.flowers,
  seed: anatomyReferences.seed,
}

function organ(id, name, term, en, fr, description, source, detail) {
  return { id, name, term, en, fr, description, source, ...(detail ? { detail } : {}) }
}

const seed = organ('seed', 'البذرة', 'Semen', 'Seed', 'Graine',
  'تنمو البذرة من بويضة بعد الإخصاب. يحمي غلافها الجنين، ويمكن أن ينمو منها نبات جديد حين تتوافر ظروف الإنبات.', 'ksuSeed', 'seed')
const embryo = organ('embryo', 'الجنين', 'Embryo', 'Embryo', 'Embryon',
  'النبات الصغير داخل البذرة. يتكوّن من محور يحمل الجذير والريشة وفلقة واحدة أو أكثر، ثم يبدأ نموه عند الإنبات.', 'seed', 'seed')
const pedicel = organ('pedicel', 'سويقة الزهرة', 'Pedicellus', 'Flower stalk', 'Pédicelle',
  'ساق قصيرة تصل الزهرة بمحور النورة، وتحملها وتصل أنسجتها الناقلة بأنسجة النبات.', 'ksuFlower', 'inflorescence')
const petals = organ('petals', 'التويج', 'Corolla', 'Corolla', 'Corolle',
  'مجموعة بتلات الزهرة. وقد يساعد لون البتلات وشكلها في جذب الملقِّحات وتوجيهها نحو مركز الزهرة.', 'ksuFlower', 'corolla')

export const khuzamaScenes = {
  tree: {
    name: 'العشبة كاملة',
    note: 'تتفرّع سيقان الخزامى من القاعدة. تظهر الأزهار عند أطرافها، وتحمل بعض الفروع ثمارًا قرصية مجنّحة في مواضع الأزهار الأقدم.',
    source: 'saudi', references: ['siwar', 'specimen'],
    parts: [
      organ('roots', 'الجذور', 'Radices', 'Roots', 'Racines',
        'أعضاء تثبّت النبات في التربة وتمتصّ الماء والأملاح الذائبة فيها، ثم تصلها بأنسجة الساق الناقلة.', 'ksuRoot', 'root'),
      organ('stem', 'الساق العشبية', 'Caulis herbaceus', 'Herbaceous stem', 'Tige herbacée',
        'ساق يغلب على أجزائها الحديثة النسيج الطري. تحمل الأوراق والأزهار والثمار، وتنقل أنسجتها الماء والسكريات بين أعضاء النبات.', 'ksu', 'stem'),
      organ('leaves', 'الأوراق', 'Folia', 'Leaves', 'Feuilles',
        'أعضاء تنمو على عُقَد الساق. تلتقط الأوراق الخضراء الضوء وتستخدم طاقته لصنع السكريات من الماء وثاني أكسيد الكربون.', 'leaves', 'leaf'),
      organ('flowers', 'الأزهار', 'Flores', 'Flowers', 'Fleurs',
        'أعضاء التكاثر في النباتات المزهرة. قد تحمل الزهرة أعضاء تنتج حبوب اللقاح وأعضاء تحوي البويضات، فتتكوّن البذور بعد الإخصاب.', 'ksuFlower', 'flower'),
      organ('fruits', 'الثمار المجنّحة', 'Siliculae alatae', 'Winged silicles', 'Silicules ailées',
        'الثمرة تحيط بالبذور النامية. في بعض الثمار الجافة يمتدّ جدارها على شكل جناح رقيق يساعد الريح على حمل الثمرة وما بداخلها.', 'saudi', 'fruit'),
    ],
  },
  root: {
    name: 'الجذر',
    note: 'تُبيّن العينة جذرًا رئيسًا دقيقًا تتفرّع منه جذور أصغر. يُكبّر الرسم القلنسوة وبعض الشعيرات لتتبّع موضع الامتصاص خلف القمة.',
    source: 'specimen', references: ['ksuRoot'],
    parts: [
      organ('main-root', 'الجذر الرئيسي', 'Radix primaria', 'Primary root', 'Racine principale',
        'ينشأ من جذير الجنين، وتمتدّ منه الجذور الجانبية. يساعد امتداده في تثبيت النبات والوصول إلى الماء.', 'ksuRoot'),
      organ('lateral-roots', 'الجذور الجانبية', 'Radices laterales', 'Lateral roots', 'Racines latérales',
        'جذور تتكوّن داخل جذر أكبر ثم تخرج من جانبيه. توسّع شبكة الجذور والحجم الذي يستكشفه النبات من التربة.', 'ksuRoot'),
      organ('root-cap', 'قلنسوة الجذر', 'Calyptra', 'Root cap', 'Coiffe racinaire',
        'نسيج يغطي طرف الجذر النامي ويحمي الخلايا التي تنقسم خلفه في أثناء اختراق التربة.', 'ksuRoot'),
      organ('root-hairs', 'الشعيرات الجذرية', 'Pili radicales', 'Root hairs', 'Poils absorbants',
        'امتدادات دقيقة لخلايا بشرة الجذر. تزيد مساحة ملامسة التربة وامتصاص الماء والأملاح، وتظهر خلف القمة النامية.', 'ksuRoot'),
    ],
  },
  stem: {
    name: 'الساق العشبية',
    note: 'تتصل الورقة بالساق عند العقدة. ويكشف قطع مائل أعلى النموذج بشرة الساق وأنسجتها الناقلة والنخاع في الوسط. كُبّر سُمك الطبقات للتوضيح.',
    source: 'anatomy', references: ['ksu', 'stems'],
    parts: [
      organ('internode', 'السَّلامية', 'Internodium', 'Internode', 'Entre-nœud',
        'الجزء الممتد من الساق بين عقدتين متتاليتين. باستطالته تتباعد الأوراق الموجودة عند العُقَد.', 'stems'),
      organ('node', 'العُقدة', 'Nodus', 'Node', 'Nœud',
        'موضع اتصال ورقة أو أكثر بالساق. يوجد في إبط الورقة غالبًا برعم يمكن أن ينمو إلى فرع جانبي.', 'stems'),
      organ('bud', 'البرعم الإبطي', 'Gemma axillaris', 'Axillary bud', 'Bourgeon axillaire',
        'بداية فرع جديد في الزاوية بين الورقة والساق. يحتوي على أنسجة صغيرة قد تنمو إلى ساق وأوراق أو أزهار.', 'stems'),
      organ('epidermis', 'البَشَرة', 'Epidermis', 'Epidermis', 'Épiderme',
        'نسيج يغطي السطح الخارجي للأعضاء الفتية. يحمي الأنسجة الداخلية، وتحدّ الطبقة الشمعية التي تعلوه من فقد الماء.', 'stems'),
      organ('cortex', 'القشرة', 'Cortex', 'Cortex', 'Cortex',
        'نسيج بين بشرة الساق وأنسجتها الناقلة. قد يحتوي خلايا تخزّن الغذاء أو تقوم بالبناء الضوئي أو تساعد في دعامة الساق.', 'stems'),
      organ('cambium', 'الكامبيوم الوعائي', 'Cambium vasculare', 'Vascular cambium', 'Cambium vasculaire',
        'طبقة من خلايا تنقسم بين الخشب واللحاء. حين تنشط تُنتج خشبًا إلى الداخل ولحاءً إلى الخارج.', 'stems'),
      organ('phloem', 'اللِّحاء الناقل', 'Phloema', 'Phloem', 'Phloème',
        'نسيج ينقل السكريات ومواد عضوية أخرى من مواضع إنتاجها أو تخزينها إلى الأعضاء التي تستهلكها أو تختزنها.', 'ksu'),
      organ('xylem', 'الخَشب الناقل', 'Xylema', 'Xylem', 'Xylème',
        'نسيج تصعد عبر أوعيته المياه والأملاح من الجذور إلى بقية النبات. ويوجد أيضًا في السيقان العشبية.', 'ksu'),
      organ('pith', 'النُّخاع', 'Medulla', 'Pith', 'Moelle',
        'نسيج في مركز كثير من السيقان. تتكوّن معظم خلاياه من خلايا حيّة تستطيع تخزين الماء ومركّبات الغذاء.', 'stems'),
    ],
  },
  leaf: {
    name: 'الورقة المفصّصة',
    note: 'تُظهر الورقة السفلية فصوصًا على جانبي العِرق الأوسط وفصًّا طرفيًّا أعرض. على السطح السفلي شعيرات تُرى هنا بتكبير تعليمي.',
    source: 'specimen', references: ['anatomy', 'ksuLeaf'],
    parts: [
      organ('petiole', 'عنق الورقة', 'Petiolus', 'Petiole', 'Pétiole',
        'الجزء الذي يصل نصل الورقة بالساق حين يكون للورقة عنق. تمرّ فيه الأنسجة الناقلة من الساق إلى النصل وبالعكس.', 'ksuLeaf'),
      organ('blade', 'نصل الورقة', 'Lamina', 'Leaf blade', 'Limbe',
        'الجزء العريض من الورقة. تتوزّع فيه العروق، وتحتوي أنسجته الخضراء على خلايا تقوم بالبناء الضوئي.', 'ksuLeaf'),
      organ('lobes', 'فصوص الحافّة', 'Lobi folii', 'Leaf lobes', 'Lobes foliaires',
        'بروزات في حافة النصل تفصل بينها تجاويف. تبقى الفصوص متصلة بنصل واحد في الورقة البسيطة المفصّصة.', 'leaves'),
      organ('veins', 'عروق الورقة', 'Nervi folii', 'Leaf veins', 'Nervures',
        'حزم من الأنسجة الناقلة داخل النصل. تحمل المياه والأملاح إليه والسكريات منه، وتساعد في دعم سطحه.', 'ksuLeaf'),
      organ('hairs', 'الشعيرات السطحية', 'Trichomata', 'Trichomes', 'Trichomes',
        'زوائد تنشأ من بشرة النبات. وقد تساعد الشعيرات غير الغدّية في تقليل فقد الماء أو تعوق حركة بعض الحشرات.', 'stems'),
    ],
  },
  inflorescence: {
    name: 'النورة العنقودية',
    note: 'تخرج سويقات الأزهار من محور مشترك. ترى قرب طرفه براعم صغيرة، وتحتها أزهارًا أكبر سنًّا، وقد تترك الأزهار السفلية ثمارًا مكانها.',
    source: 'typeFlower', references: ['siwar', 'specimen'],
    parts: [
      organ('axis', 'محور النورة', 'Rhachis', 'Raceme axis', 'Axe de la grappe',
        'الساق المشتركة التي تحمل السويقات الزهرية. في النورة العنقودية تتصل السويقات بمواضع متتابعة على هذا المحور.', 'typeFlower'),
      organ('pedicels', 'السويقات الزهرية', 'Pedicelli', 'Pedicels', 'Pédicelles',
        'سيقان قصيرة تحمل كلّ واحدة منها زهرة واحدة وتصلها بمحور النورة.', 'ksuFlower'),
      organ('buds', 'البراعم الزهرية', 'Alabastra', 'Flower buds', 'Boutons floraux',
        'أزهار في طور التكوّن. تنمو أعضاؤها الداخلية داخل الكأس قبل أن تنفرج البتلات عند التفتح.', 'flowers'),
      organ('open-flowers', 'الأزهار المتفتّحة', 'Flores', 'Open flowers', 'Fleurs épanouies',
        'أزهار انفرجت أجزاؤها الخارجية، فصارت أعضاء التلقيح ظاهرة أو في متناول الملقّحات.', 'ksuFlower', 'flower'),
      organ('young-fruits', 'الثمار النامية', 'Fructus immaturi', 'Developing fruits', 'Fruits en développement',
        'ثمار فتية تنشأ غالبًا بعد إخصاب الزهرة. يستمر جدار الثمرة والبذور الموجودة داخله بالنمو أثناء النضج.', 'seed', 'fruit'),
    ],
  },
  flower: {
    name: 'الزهرة',
    note: 'تحيط أربع سبلات بأربع بتلات حرّة. في الوسط أربع أسدية طويلة واثنتان أقصر، وبينها المدقة. يتّسع الرسم لإظهار المبيض والبويضتين، وتنمو عادةً بذرة واحدة.',
    source: 'typeFlower', references: ['typeFruit', 'siwar'],
    parts: [
      pedicel,
      organ('sepals', 'الكأس والسبلات', 'Calyx', 'Calyx and sepals', 'Calice et sépales',
        'الكأس هو مجموعة السبلات الخارجية. تحيط السبلات عادةً بالزهرة وهي برعم وتحمي أعضاءها قبل التفتح.', 'ksuFlower'),
      petals,
      organ('filaments', 'خيوط الأسدية', 'Filamenta', 'Stamen filaments', 'Filets des étamines',
        'الخيط هو الجزء الرفيع من السداة الذي يحمل المتك ويوصله ببقية الزهرة.', 'ksuFlower'),
      organ('anthers', 'المتوك', 'Antherae', 'Anthers', 'Anthères',
        'المتك هو الجزء من السداة الذي تتكوّن فيه حبوب اللقاح داخل أكياس لقاحية. تتحرّر الحبوب عند النضج.', 'flowers'),
      organ('nectaries', 'الغدد الرحيقية', 'Nectaria', 'Nectaries', 'Nectaires',
        'أنسجة تفرز الرحيق، وهو سائل غنيّ بالسكريات. وقد يجتذب الرحيق حشرات أو حيوانات تحمل حبوب اللقاح بين الأزهار.', 'ksuNectar'),
      organ('ovary', 'المبيض', 'Ovarium', 'Ovary', 'Ovaire',
        'الجزء القاعدي من المدقة، وفيه البويضات. ينمو جداره عادةً بعد الإخصاب ليكوّن جدار الثمرة.', 'flowers'),
      organ('ovules', 'البويضات', 'Ovula', 'Ovules', 'Ovules',
        'تراكيب داخل المبيض تضمّ الكيس الجنيني الذي توجد فيه الخلية البيضية. تتحوّل البويضة بعد الإخصاب إلى بذرة.', 'flowers'),
      organ('style', 'القلم', 'Stylus', 'Style', 'Style',
        'الجزء الذي يصل الميسم بالمبيض. ينمو أنبوب اللقاح عادةً خلال أنسجته حتى يبلغ البويضة.', 'flowers'),
      organ('stigma', 'الميسم', 'Stigma', 'Stigma', 'Stigmate',
        'السطح الذي يستقبل حبوب اللقاح في المدقة. تنبت عليه الحبة المتوافقة ويبدأ منها نمو أنبوب اللقاح.', 'flowers'),
    ],
  },
  corolla: {
    name: 'التويج والبتلات الأربع',
    note: 'تنتظم البتلات الأربع على هيئة صليب. لكلّ بتلة قاعدة ضيقة يُقال لها الظفر، تتّسع تدريجيًّا إلى الطرف الليلكي الظاهر.',
    source: 'typeFlower', references: ['specimen', 'siwar'],
    parts: ['الأولى', 'الثانية', 'الثالثة', 'الرابعة'].map((label, index) =>
      organ('petal-' + (index + 1), 'البتلة ' + label, 'Petalum', 'Petal', 'Pétale',
        'البتلة إحدى أوراق التويج الزهري. وقد يساعد لونها وعروقها وشكلها الملقّحات على الاهتداء إلى وسط الزهرة.', 'ksuFlower')),
  },
  fruit: {
    name: 'الثمرة المجنّحة',
    note: 'القرص الظاهر ثمرة جافة. يمتدّ جدارها على جانبي الوسط في جناحين رقيقين. داخل الوسط بذرة واحدة في العينة، ويفتحها الرسم بمقطع تعليمي.',
    source: 'typeFruit', references: ['saudi', 'specimen'],
    parts: [
      organ('wing', 'جناح الثمرة', 'Ala fructus', 'Fruit wing', 'Aile du fruit',
        'امتداد رقيق ينشأ من جدار بعض الثمار. تزيد مساحته مقاومة الهواء، فيساعد على انتقال الثمرة وبذرتها بالريح.', 'saudi'),
      organ('fruit-wall', 'جدار الثمرة', 'Pericarpium', 'Fruit wall', 'Péricarpe',
        'نسيج يحيط بالبذرة في الثمرة ويُشتقّ عادةً من جدار مبيض الزهرة. وقد يجفّ عند النضج، كما في الخزامى.', 'seed'),
      seed, embryo,
    ],
  },
  seed: {
    name: 'البذرة والجنين',
    note: 'تظهر البذرة في المقطع بغلافها، وفلقتين مطويّتين غير متساويتين، وجذير ملاصق لإحداهما. كُبّرت الريشة الصغيرة بين الفلقتين لتمييز موضعها.',
    source: 'typeFruit', references: ['ksuSeed'],
    parts: [
      organ('coat', 'غلاف البذرة', 'Testa', 'Seed coat', 'Tégument de la graine',
        'غلاف واقٍ ينشأ من أغلفة البويضة. يحيط بالجنين وبالأنسجة المختزنة ويخفّف أثر الصدمات وفقد الماء.', 'seed'),
      organ('cotyledons', 'الفلقتان', 'Cotyledones', 'Cotyledons', 'Cotylédons',
        'الفلقة ورقة جنينية. قد تخزّن الغذاء أو تنقله إلى الجنين عند الإنبات. للنباتات ثنائية الفلقة فلقتان.', 'ksuSeed'),
      organ('radicle', 'الجُذير', 'Radicula', 'Radicle', 'Radicule',
        'الجزء الجنيني الذي يُنشئ الجذر الأول للنبات. يبرز عادةً من البذرة في بداية الإنبات.', 'ksuSeed'),
      organ('plumule', 'الريشة', 'Plumula', 'Plumule', 'Plumule',
        'الطرف النامي من الساق الجنينية، ويتكوّن منه المجموع الخضري بما يحمله من ساق وأوراق.', 'ksuSeed'),
    ],
  },
}

export const khuzamaFruit = {
  shortcut: 'افتح ثمرة الخزامى',
  layers: ['wing', 'fruit-wall', 'seed', 'embryo'],
  actions: ['استكشف اتصال الجناح بالثمرة', 'اكشف البذرة داخل الثمرة', 'افتح البذرة لترى الجنين'],
  titles: [
    'ثمرة مجنّحة كاملة. يمتد جناحها الرقيق على جانبي الجدار المحيط بالبذرة.',
    'أُزيح جزء من الجناح ليتضح موضع اتصاله بجدار الثمرة.',
    'انكشف جدار الثمرة عن بذرة واحدة لها غلاف مستقل.',
    'انفتح غلاف البذرة وظهر الجنين بفلقتيه المطويّتين وجذيره.',
  ],
  references: ['specimen', 'typeFruit', 'typeFruit', 'typeFruit'],
  referenceLabels: ['صورة الثمرة والبذرة', 'رسم جناح الثمرة ومقطعها', 'مقطع الثمرة والبذرة', 'مقطع الفلقتين والجذير'],
}
