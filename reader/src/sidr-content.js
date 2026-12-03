export const sidrSources = {
  siwar: {
    label: 'معجم سوار للنباتات والأزهار · السدر الشوكي',
    url: 'https://siwar.ksaa.gov.sa/dicts/nabat-test/entry/?id=93d8965c-96bf-4874-887d-09f126d12a8c',
  },
  ncvc: {
    label: 'المركز الوطني لتنمية الغطاء النباتي ومكافحة التصحر · السدر',
    url: 'https://ncvc.gov.sa/ar/digitalKnowledge/PlantDiversity/Pages/Ziziphus-spina-christi.aspx',
  },
  riyadh: {
    label: 'الهيئة الملكية لمدينة الرياض · دليل نباتات الرياض، السدر',
    url: 'https://www.rcrc.gov.sa/wp-content/uploads/2023/05/006792.pdf#page=323',
  },
  agroforestry: {
    label: 'المركز الدولي للحراجة الزراعية · جذور السدر',
    url: 'https://apps.worldagroforestry.org/treedb2/AFTPDFS/Zizyphus_spina-christi.PDF?Spid=741#page=4',
  },
  flora: {
    label: 'فلورا باكستان في موسوعة نباتات العالم · السدر',
    url: 'https://www.worldfloraonline.org/taxon/wfo-0001131308',
  },
  doh: {
    label: 'دائرة الصحة بأبوظبي · الموسوعة النباتية، السدر',
    url: 'https://medicinalplants.doh.gov.ae/Encyclopedia-of-medicine-plant-of-UAE/Ziziphus-spina--Christi',
  },
  ksu: {
    label: 'جامعة الملك سعود · تركيب أعضاء النبات ووظائفها',
    url: 'https://faculty.ksu.edu.sa/sites/default/files/10%20PLANT%20ORGANS.pdf#page=10',
  },
  roots: {
    label: 'جامعة رايس · أوبنستاكس، تركيب الجذر',
    url: 'https://openstax.org/books/biology-2e/pages/30-3-roots',
  },
  stems: {
    label: 'جامعة رايس · أوبنستاكس، تركيب الساق ونموها',
    url: 'https://openstax.org/books/biology-2e/pages/30-2-stems',
  },
  flowers: {
    label: 'جامعة رايس · أوبنستاكس، أعضاء الزهرة',
    url: 'https://openstax.org/books/biology-2e/pages/32-1-reproductive-development-and-structure',
  },
  fruit: {
    label: 'جامعة كاليفورنيا · طبقات الثمرة الحسلية',
    url: 'https://ucanr.edu/sites/default/files/2020-10/337178.pdf#page=12',
  },
  seed: {
    label: 'جامعة رايس · أوبنستاكس، البذرة والجنين',
    url: 'https://openstax.org/books/biology-2e/pages/32-2-pollination-and-fertilization',
  },
}

export const sidrScenes = {
  tree: {
    name: 'الشجرة كاملة',
    note: 'يمثّل الرسم مدخل «السدر الشوكي» في سوار. جُمعت فيه الأزهار والثمار لتسهيل المقارنة بينهما.',
    parts: [
      {
        id: 'roots', name: 'الجذور', term: 'Radices', en: 'Roots', fr: 'Racines',
        description: 'يمتد المجموع الجذري للسدر في عمق التربة وجوانبها. تظهر هنا بنيته تحت سطح الأرض.', source: 'riyadh', detail: 'root',
      },
      {
        id: 'trunk', name: 'الجذع', term: 'Truncus', en: 'Trunk', fr: 'Tronc',
        description: 'يسند الجذع الخشبي تاج الشجرة. يغطي سطحه قلف خشن تتخلله شقوق طولية.', source: 'siwar', detail: 'stem',
      },
      {
        id: 'branches', name: 'الأفرع', term: 'Rami', en: 'Branches', fr: 'Branches',
        description: 'تنتشر الأفرع في التاج وتتعرج وتتداخل. تحمل أغصانها الفتية الأوراق والأشواك.', source: 'siwar', detail: 'twig',
      },
      {
        id: 'leaves', name: 'الأوراق', term: 'Folia', en: 'Leaves', fr: 'Feuilles',
        description: 'تتعاقب الأوراق على الغصن. لكل ورقة نصل واحد تبرز فيه ثلاثة عروق تنطلق من قاعدته.', source: 'siwar', detail: 'leaf',
      },
      {
        id: 'thorns', name: 'الأشواك الأذينية', term: 'Spinae stipulares', en: 'Stipular spines', fr: 'Épines stipulaires',
        description: 'عند قاعدة الورقة قد ترى زوجًا من الأشواك أصله أذينتان متحوّرتان. إحداهما مستقيمة والأخرى معقوفة.', source: 'ncvc', detail: 'twig',
      },
      {
        id: 'flowers', name: 'الأزهار', term: 'Flores', en: 'Flowers', fr: 'Fleurs',
        description: 'تتجمع الأزهار الصغيرة عند إبط الورقة، في الزاوية التي يصنعها عنقها مع الغصن. لونها أخضر مصفر إلى كريمي.', source: 'siwar', detail: 'flower',
      },
      {
        id: 'fruits', name: 'الثمار (النَّبِق)', term: 'Drupae', en: 'Drupes', fr: 'Drupes',
        description: 'ثمرة السدر حسلة صغيرة لحمية لها نواة صلبة. تتغير خضرتها إلى الأصفر أو البني المحمر مع النضج.', source: 'siwar', detail: 'fruit',
      },
    ],
  },
  root: {
    name: 'الجذر',
    note: 'وُصف للسدر جذر وتدي متعمّق. يوضح الرسم التفرعات والقمة والشعيرات وفق التركيب العام للجذر، بأحجام مكبّرة للتعلّم.',
    parts: [
      {
        id: 'main-root', name: 'الجذر الوتدي', term: 'Radix primaria', en: 'Taproot', fr: 'Racine pivotante',
        description: 'هو المحور الرئيس للمجموع الجذري. يتعمق في التربة وتتفرع منه الجذور الجانبية.', source: 'agroforestry',
      },
      {
        id: 'lateral-roots', name: 'الجذور الجانبية', term: 'Radices laterales', en: 'Lateral roots', fr: 'Racines latérales',
        description: 'جذور تنشأ من داخل جذر أكبر ثم تخرج من جانبه. يوسّع امتدادها الحيز الذي يستكشفه النبات في التربة.', source: 'roots',
      },
      {
        id: 'rootlets', name: 'الجذيرات الدقيقة', term: 'Radicellae', en: 'Rootlets', fr: 'Radicelles',
        description: 'تفرعات جذرية رفيعة لها قمم نامية خاصة بها. على أسطح أجزائها الفتية تتكون الشعيرات الجذرية.', source: 'roots',
      },
      {
        id: 'root-tip', name: 'قمة الجذر', term: 'Apex radicis', en: 'Root tip', fr: 'Apex racinaire',
        description: 'تقع منطقة انقسام الخلايا قرب طرف الجذر. تغطي الطرف قلنسوة تحمي الأنسجة النامية أثناء اختراق التربة.', source: 'roots',
      },
      {
        id: 'root-hairs', name: 'الشعيرات الجذرية', term: 'Root hairs', termLang: 'en', en: 'Root hairs', fr: 'Poils absorbants',
        description: 'كل شعيرة امتداد دقيق لخلية من البشرة. تظهر خلف قمة الجذر وتزيد مساحة امتصاص الماء والأملاح.', source: 'roots',
      },
    ],
  },
  stem: {
    name: 'مقطع في الساق الخشبية',
    note: 'مقطع تخطيطي يوضح ترتيب الأنسجة في ساق خشبية ثنائية الفلقة. سُمك الطبقات وألوانها اصطلاحيان لتمييزها.',
    parts: [
      {
        id: 'bark', name: 'القلف الخارجي', term: 'Outer bark', termLang: 'en', en: 'Outer bark', fr: 'Écorce externe',
        description: 'يغطي السطح الخارجي الواقي الساق. ويشمل القلف بالمعنى التشريحي الأنسجة كلها خارج الكامبيوم الوعائي، ومنها اللحاء.', source: 'stems',
      },
      {
        id: 'phloem', name: 'اللّحاء', term: 'Phloema', en: 'Phloem', fr: 'Phloème',
        description: 'نسيج ناقل يقع خارج الكامبيوم الوعائي. يوزّع السكريات من مواقع إنتاجها أو تخزينها إلى الأجزاء التي تستهلكها.', source: 'stems',
      },
      {
        id: 'cambium', name: 'الكامبيوم الوعائي', term: 'Cambium vasculare', en: 'Vascular cambium', fr: 'Cambium vasculaire',
        description: 'شريط رقيق من خلايا تنقسم مع ازدياد سُمك الساق. يعطي خشبًا ثانويًا نحو الداخل ولحاءً ثانويًا نحو الخارج.', source: 'stems',
      },
      {
        id: 'xylem', name: 'الخشب', term: 'Xylema', en: 'Xylem', fr: 'Xylème',
        description: 'نسيج داخل الكامبيوم. تنقل عناصره الموصلة الماء والأملاح من الجذور، وتساهم خلاياه المتخشبة في دعم الساق.', source: 'stems',
      },
      {
        id: 'pith', name: 'النخاع', term: 'Medulla', en: 'Pith', fr: 'Moelle',
        description: 'نسيج في وسط الساق الفتية تحيط به الأنسجة الوعائية. يظهر هنا في مركز المقطع.', source: 'stems',
      },
    ],
  },
  twig: {
    name: 'الغصن والأشواك',
    note: 'تظهر الأشواك الأذينية عند عُقَد الغصن. تتفاوت الأشواك بين الأفرع وقد تغيب عند بعض العقد.',
    parts: [
      {
        id: 'shoot', name: 'الغصن الفتي', term: 'Ramulus', en: 'Young shoot', fr: 'Jeune rameau',
        description: 'فرع حديث النمو تتوزع عليه الأوراق تباعًا. تظهر عليه انعطافات خفيفة عند تتابع العُقَد.', source: 'siwar',
      },
      {
        id: 'node', name: 'العُقدة', term: 'Nodus', en: 'Node', fr: 'Nœud',
        description: 'موضع اتصال الورقة بالساق. تتعاقب العقد على الغصن، وينشأ البرعم الإبطي في إبط الورقة.', source: 'ksu',
      },
      {
        id: 'internode', name: 'السَّلامية', term: 'Internodium', en: 'Internode', fr: 'Entre-nœud',
        description: 'الجزء من الساق الممتد بين عقدتين متتاليتين. اتبع الغصن من قاعدة ورقة إلى قاعدة الورقة التالية لتتبّع سلامية واحدة.', source: 'ksu',
      },
      {
        id: 'bud', name: 'البرعم الإبطي', term: 'Gemma axillaris', en: 'Axillary bud', fr: 'Bourgeon axillaire',
        description: 'يقع في الزاوية بين الورقة والغصن. يحتوي أنسجة نامية يمكن أن تعطي فرعًا جانبيًا.', source: 'stems',
      },
      {
        id: 'straight-spine', name: 'الشوكة المستقيمة', term: 'Spina stipularis recta', en: 'Straight stipular spine', fr: 'Épine stipulaire droite',
        description: 'إحدى أُذينتي الورقة تحوّرت إلى شوكة بارزة مستقيمة. تكون عادةً أطول من رفيقتها المعقوفة عند العقدة.', source: 'doh',
      },
      {
        id: 'curved-spine', name: 'الشوكة المعقوفة', term: 'Spina stipularis recurva', en: 'Recurved stipular spine', fr: 'Épine stipulaire recourbée',
        description: 'هي الأُذينة الثانية في الزوج الشوكي. ترتد قمتها إلى الخلف وتبدو أقصر من الشوكة المستقيمة.', source: 'doh',
      },
    ],
  },
  leaf: {
    name: 'الورقة',
    note: 'تبرز في ورقة السدر ثلاثة عروق رئيسية من القاعدة. كُبّرت حافة النصل لإظهار تسنينها الدقيق.',
    parts: [
      {
        id: 'petiole', name: 'عنق الورقة', term: 'Petiolus', en: 'Petiole', fr: 'Pétiole',
        description: 'الجزء القصير الذي يصل قاعدة النصل بعقدة الغصن. تقع قاعدته بين موضعي الأُذينتين.', source: 'flora',
      },
      {
        id: 'blade', name: 'نصل الورقة', term: 'Lamina', en: 'Leaf blade', fr: 'Limbe',
        description: 'الجزء العريض المسطح من الورقة. شكله بيضوي أو إهليلجي ولا ينقسم إلى وريقات.', source: 'siwar',
      },
      {
        id: 'veins', name: 'العروق القاعدية الثلاثة', term: 'Nervi basales', en: 'Basal veins', fr: 'Nervures basales',
        description: 'ابدأ من قاعدة النصل عند العنق. يمتد عرق في الوسط ويصعد عرقان واضحان على جانبيه.', source: 'ncvc',
      },
      {
        id: 'margin', name: 'حافة النصل', term: 'Margo folii', en: 'Leaf margin', fr: 'Marge du limbe',
        description: 'تحيط بالنصل حافة تحمل أسنانًا صغيرة. قد يبدو التسنين خفيفًا عند النظر إلى الورقة من بعيد.', source: 'siwar',
      },
    ],
  },
  flower: {
    name: 'الزهرة',
    note: 'زهرة السدر صغيرة، بأجزاء خارجية خماسية. يوضح القطاع الطولي موضع البويضات، وتستند تفاصيل القرص والمبيض إلى وصف النوع في الفلورا.',
    parts: [
      {
        id: 'pedicel', name: 'عُنَيْق الزهرة', term: 'Pedicellus', en: 'Pedicel', fr: 'Pédicelle',
        description: 'يحمل زهرة واحدة ضمن مجموعة الأزهار النامية في إبط الورقة. ينتهي عند قاعدة الزهرة.', source: 'flora',
      },
      {
        id: 'sepals', name: 'السبلات', term: 'Sepala', en: 'Sepals', fr: 'Sépales',
        description: 'يتكون الكأس من خمسة فصوص عريضة مثلثة تقريبًا، متصلة في القاعدة على شكل كأس ضحلة.', source: 'doh',
      },
      {
        id: 'petals', name: 'البتلات', term: 'Petala', en: 'Petals', fr: 'Pétales',
        description: 'تكوّن البتلات الخمس تويج الزهرة. تتناوب مع فصوص الكأس، وتضيق كل بتلة عند قاعدتها.', source: 'doh', detail: 'corolla',
      },
      {
        id: 'filaments', name: 'خيوط الأسدية', term: 'Filamenta', en: 'Stamen filaments', fr: 'Filets des étamines',
        description: 'لكل سداة خيط يحمل المتك. في زهرة السدر خمس أسدية، تقابل كل واحدة منها بتلة.', source: 'doh',
      },
      {
        id: 'anthers', name: 'المُتوك', term: 'Antherae', en: 'Anthers', fr: 'Anthères',
        description: 'الأجزاء التي تتكون فيها حبوب اللقاح. يحمل خيط كل سداة متكًا عند طرفه.', source: 'flowers',
      },
      {
        id: 'nectary', name: 'القرص الرحيقي', term: 'Discus nectarifer', en: 'Nectary disc', fr: 'Disque nectarifère',
        description: 'قرص مفلطح في وسط الزهرة يفرز الرحيق. تظهر في محيطه عشرة فصوص صغيرة، تحيط بقاعدة القلم.', source: 'flora',
      },
      {
        id: 'ovary', name: 'المِبيض', term: 'Ovarium', en: 'Ovary', fr: 'Ovaire',
        description: 'يقع في قاعدة المدقة. يكشف القطع الطولي حجرتين داخليتين، في كل حجرة بويضة واحدة قبل الإخصاب.', source: 'doh',
      },
      {
        id: 'style', name: 'قلم المدقة', term: 'Stylus', en: 'Style', fr: 'Style',
        description: 'جزء قصير يصل المبيض بموضع استقبال اللقاح. ينقسم القلم قرب قمته إلى فرعين.', source: 'doh',
      },
      {
        id: 'stigma', name: 'المَيْسَم', term: 'Stigma', en: 'Stigma', fr: 'Stigmate',
        description: 'سطح استقبال حبوب اللقاح عند قمة المدقة. تنبت عليه حبة لقاح ملائمة، ثم تنمو أنبوبتها نحو المبيض.', source: 'flowers',
      },
      {
        id: 'ovules', name: 'البويضات', term: 'Ovula', en: 'Ovules', fr: 'Ovules',
        description: 'توجد بويضة في كل من حجرتي المبيض. يمكن أن تتطور البويضة بعد الإخصاب إلى بذرة.', source: 'doh',
      },
    ],
  },
  corolla: {
    name: 'التويج وبتلاته الخمس',
    note: 'التويج هو مجموع البتلات. جرّب سحب بتلة واحدة لترى موضعها بالنسبة إلى الأربع الباقية. الأرقام هنا تميّز مواضع البتلات في الرسم.',
    parts: ['الأولى','الثانية','الثالثة','الرابعة','الخامسة'].map((order,i)=>({
      id: 'petal-'+(i+1), name: 'البتلة '+order, term: 'Petalum', en: 'Petal', fr: 'Pétale',
      description: 'واحدة من خمس بتلات تكوّن التويج. قاعدتها ضيقة، وطرفها متّسع ومقعّر. يقابل كل بتلة في زهرة السدر موضع سداة.',
      source: 'doh',
    })),
  },
  fruit: {
    name: 'الثمرة',
    note: 'النبق ثمرة حسلية. يبيّن المقطع قشرتها ولبّها والنواة الصلبة التي تحتوي على بذرة أو بذرتين بحسب الثمرة.',
    parts: [
      {
        id: 'skin', name: 'قشرة الثمرة', term: 'Exocarpium', en: 'Exocarp', fr: 'Épicarpe',
        description: 'طبقة رقيقة تغطي سطح الثمرة، وهي الجزء الخارجي من جدارها. يتبدل لون النبق مع النضج.', source: 'siwar',
      },
      {
        id: 'pulp', name: 'اللُّب اللحمي', term: 'Mesocarpium', en: 'Mesocarp', fr: 'Mésocarpe',
        description: 'الطبقة الوسطى اللحمية من جدار الثمرة. تقع تحت القشرة وتحيط بالنواة الصلبة.', source: 'fruit',
      },
      {
        id: 'stone', name: 'النواة الصلبة', term: 'Endocarpium', en: 'Stone (hardened endocarp)', fr: 'Noyau (endocarpe durci)',
        description: 'هي الطبقة الداخلية المتصلّبة من جدار الثمرة. عند فتحها تنكشف البذرة الموجودة داخلها.', source: 'fruit',
      },
      {
        id: 'seeds', name: 'البذور داخل النواة', term: 'Semina', en: 'Seeds', fr: 'Graines',
        description: 'تحتوي نواة النبق على بذرة أو بذرتين. لكل بذرة غلاف خاص يحيط بمحتوياتها.', source: 'siwar', detail: 'seed',
      },
    ],
  },
  seed: {
    name: 'البذرة والجنين',
    note: 'يعرض هذا المقطع تركيبًا تعليميًا عامًا لجنين ثنائي الفلقة. رُسمت الأجزاء الداخلية بألوان وأحجام تساعد على تمييزها.',
    parts: [
      {
        id: 'coat', name: 'غلاف البذرة', term: 'Seed coat', termLang: 'en', en: 'Seed coat', fr: 'Tégument de la graine',
        description: 'غلاف يحيط بمحتويات البذرة ويحميها. يتكوّن من أغلفة البويضة، ويقع داخل النواة الصلبة للثمرة.', source: 'seed',
      },
      {
        id: 'cotyledons', name: 'الفَلْقتان', term: 'Cotyledones', en: 'Cotyledons', fr: 'Cotylédons',
        description: 'ورقتان جنينيتان تتصلان بمحور الجنين. تشاركان في إمداد البادرة بالغذاء في المراحل الأولى للإنبات.', source: 'seed',
      },
      {
        id: 'plumule', name: 'الرِّيشة الجنينية', term: 'Plumula', en: 'Plumule', fr: 'Gemmule',
        description: 'برعم صغير من الجنين يحمل بدايات الأوراق. ينمو منه الجزء الهوائي الأول للبادرة.', source: 'seed',
      },
      {
        id: 'radicle', name: 'الجُذَيْر الجنيني', term: 'Radicula', en: 'Radicle', fr: 'Radicule',
        description: 'طرف الجنين الذي ينمو منه الجذر الأول للبادرة. يكون من أوائل الأجزاء التي تبرز عند الإنبات.', source: 'seed',
      },
    ],
  },
}
