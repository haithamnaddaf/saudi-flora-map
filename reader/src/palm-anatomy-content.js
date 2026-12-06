export const palmSources = {
  siwar: {
    label: 'معجم سوار للنباتات والأزهار · صور نخيل التمر',
    url: 'https://siwar.ksaa.gov.sa/dicts/nabat-test/entry/?id=2e616c6d-d044-4ef3-981c-99b358724605',
  },
  ksuPalm: {
    label: 'جامعة الملك سعود · نخيل التمر وأعضاؤه',
    url: 'https://faculty.ksu.edu.sa/ar/aalebidi/course-material/160843',
  },
  ncpd: {
    label: 'المركز الوطني للنخيل والتمور · السعف والخوص والكرب والليف',
    url: 'https://ncpd.gov.sa/ar/info',
  },
  faoPalm: {
    label: 'منظمة الأغذية والزراعة · الوصف النباتي لنخيل التمر',
    url: 'https://www.fao.org/4/y4360e/y4360e05.htm',
  },
  faoOffshoot: {
    label: 'منظمة الأغذية والزراعة · الفسائل ونموّها',
    url: 'https://www.fao.org/4/y4360e/y4360e09.htm',
  },
  palmStem: {
    label: 'جامعة فلوريدا · مقطع في ساق النخيل وحزمها الوعائية',
    url: 'https://ask.ifas.ufl.edu/publication/EP473/pdf#page=2',
  },
  roots: {
    label: 'جامعة رايس · أوبنستاكس، تركيب الجذر ووظائفه',
    url: 'https://openstax.org/books/biology-2e/pages/30-3-roots',
  },
  stems: {
    label: 'جامعة رايس · أوبنستاكس، أنسجة الساق',
    url: 'https://openstax.org/books/biology-2e/pages/30-2-stems',
  },
  ksuLeaf: {
    label: 'جامعة الملك سعود · تركيب الورقة',
    url: 'https://faculty.ksu.edu.sa/sites/default/files/mqrr322nb1.pdf#page=5',
  },
  ksuFlower: {
    label: 'جامعة الملك سعود · أجزاء الزهرة ووظائفها',
    url: 'https://faculty.ksu.edu.sa/sites/default/files/bot102-10.pdf#page=1',
  },
  ksuPollination: {
    label: 'جامعة الملك سعود · الميسم والبويضة والتلقيح',
    url: 'https://faculty.ksu.edu.sa/sites/default/files/bot102-10.pdf#page=2',
  },
  faoFruit: {
    label: 'منظمة الأغذية والزراعة · تركيب التمرة ونضجها',
    url: 'https://www.fao.org/4/t0681e/t0681e03.htm',
  },
  fruitFigure: {
    label: 'منظمة الأغذية والزراعة · مقطع التمرة والبذرة، الشكل ٩',
    url: 'https://www.fao.org/4/y4360e/y4360e07.gif',
  },
  ksuSeed: {
    label: 'جامعة الملك سعود · تركيب البذرة ونموّ البادرة',
    url: 'https://faculty.ksu.edu.sa/sites/default/files/102_mml_5_mdl_0.pdf#page=22',
  },
  saudiSeedLabels: {
    label: 'أوقاف صالح الراجحي · صورة القطمير والفتيل والنقير، ص ٥٧',
    url: 'https://mcs.org.sa/ViewFile.aspx?fm=المنتجات+الثانوية+للنخيل+انواعها+وأهميتها+الإقتصادية&fn=99#page=57',
  },
  kaustGermination: {
    label: 'جامعة الملك عبدالله للعلوم والتقنية · إنبات نخيل التمر، الشكل ١',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6713301/#fig1',
  },
}

const calyx = {
  id: 'calyx', name: 'الكأس (السبلات)', term: 'Calyx', en: 'Calyx', fr: 'Calice',
  description: 'المحيط الخارجي للزهرة. يتكوّن من سبلات تحيط بالبرعم وتحمي الأعضاء التي تتشكّل داخله. في زهرة النخيل ثلاث سبلات.',
  source: 'ksuFlower',
}
const petals = {
  id: 'petals', name: 'البتلات (التويج)', term: 'Petala', en: 'Petals', fr: 'Pétales',
  description: 'أجزاء تقع داخل السبلات وتكوّن معًا التويج. تحيط بأعضاء التكاثر، وتساعد في كثير من النباتات على جذب الملقِّحات. لزهرة نخيل التمر ثلاث بتلات.',
  source: 'ksuFlower',
}
const endosperm = {
  id: 'endosperm', name: 'السُّويداء (النسيج الغذائي)', term: 'Endospermum', en: 'Endosperm', fr: 'Albumen',
  description: 'نسيج يختزن غذاءً يستعمله الجنين حين يبدأ نموّه. في نواة التمر يشغل معظم المقطع، وهو أصلب وأكبر بكثير من الجنين الصغير قرب سطح البذرة.',
  source: 'fruitFigure',
}
const embryo = {
  id: 'embryo', name: 'الجنين', term: 'Embryo', en: 'Embryo', fr: 'Embryon',
  description: 'النبات الصغير داخل البذرة. يستأنف نموّه عند الإنبات فيعطي الجذر والمجموع الخضري. في نواة التمر يقع قرب السطح، في الجانب المقابل للأخدود الطوليّ.',
  source: 'fruitFigure',
}
const qitmir = {
  id: 'membrane', name: 'القطمير (الغشاء الرقيق حول النواة)', term: 'Endocarpium', en: 'Membranous endocarp', fr: 'Endocarpe membraneux',
  description: 'غشاء رقيق مائل إلى البياض يقع بين لُبّ التمرة والنواة. قد تراه ملتصقًا بالنواة عند إخراجها من التمرة. وللبذرة غلاف آخر يكسوها تحت القطمير.',
  source: 'saudiSeedLabels',
}
const dateSeed = {
  id: 'date-seed', name: 'النَّواة (بذرة التمرة)', term: 'Semen', en: 'Date seed', fr: 'Graine de dattier',
  description: 'البذرة هي البويضة التي نمت بعد الإخصاب. نواة التمرة بذرة واحدة مستطيلة، يظهر أحد وجهيها بأخدود طويل وتضمّ بداخلها الجنين وغذاءه.',
  source: 'fruitFigure', detail: 'seed',
}

export const palmScenes = {
  tree: {
    name: 'النخلة كاملة',
    note: 'ترى نخلة تمر مؤنّثة. تجتمع سعفاتها في التاج، وتتدلّى العذوق أسفله، وتنمو فسيلة عند قاعدتها. في قائمة المشاهد زهرة من نخلة مذكّرة أيضًا لتستكشف مصدر حبوب اللقاح.',
    source: 'ksuPalm',
    references: ['siwar', 'ncpd', 'faoPalm'],
    parts: [
      {
        id: 'roots', name: 'المجموع الجذري الليفي', term: 'Fibrous root system', termLang: 'en', en: 'Fibrous root system', fr: 'Système racinaire fasciculé',
        description: 'مجموعة جذور تثبّت النبات وتمتصّ من التربة الماء والأملاح. تخرج من أسفل جذع النخلة جذور كثيرة، تتفرّع كل واحدة منها في التربة.',
        source: 'roots', detail: 'root',
      },
      {
        id: 'trunk', name: 'الجذع (ساق النخلة)', term: 'Stipe', termLang: 'en', en: 'Palm stem', fr: 'Stipe',
        description: 'الساق التي ترفع تاج النخلة وتحمل ثقل السعف والعذوق. في داخلها حزم تمتدّ على طولها لنقل الماء والأملاح والسكريات بين الجذور والأوراق والثمار.',
        source: 'palmStem', detail: 'stem',
      },
      {
        id: 'leaves', name: 'السَّعف (أوراق النخلة)', term: 'Folia pinnata', en: 'Pinnate fronds', fr: 'Palmes pennées',
        description: 'السعفة ورقة مركّبة تحمل وريقات صغيرة تُسمّى الخوص. تلتقط الوريقات الضوء، ويستخدمه النبات لصنع السكريات. وتكوّن السعفات مجتمعةً تاج النخلة.',
        source: 'ksuPalm', detail: 'leaf',
      },
      {
        id: 'offshoots', name: 'الفسائل', term: 'Basal offshoots', termLang: 'en', en: 'Basal offshoots', fr: 'Rejets basaux',
        description: 'نموّ جانبي جديد يخرج من برعم قرب قاعدة النبات الأم. تنمو للفسيلة أوراق وجذور خاصة بها، ويمكن فصلها بعد التجذّر فتنمو نخلة مستقلة.',
        source: 'faoOffshoot',
      },
      {
        id: 'bunches', name: 'العُذوق (عناقيد التمر)', term: 'Infructescences', termLang: 'en', en: 'Fruit bunches', fr: 'Régimes de dattes',
        description: 'العِذق مجموعة ثمار تحملها فروع دقيقة متصلة بحامل واحد. كانت تلك الفروع تحمل الأزهار؛ وبعد الإخصاب تنمو التمرات في مواضع الأزهار المؤنّثة.',
        source: 'faoPalm', detail: 'inflorescence',
      },
      {
        id: 'fruits', name: 'الثمار (التَّمر)', term: 'Fructus', en: 'Date fruits', fr: 'Dattes',
        description: 'الثمرة عضو يتكوّن عادةً من مبيض الزهرة ويحمي ما ينمو داخله من بذور. في نخيل التمر يحيط اللبّ الحلو ببذرة واحدة تُعرف بالنواة.',
        source: 'faoFruit', detail: 'fruit',
      },
    ],
  },
  root: {
    name: 'الجذور الليفية',
    note: 'تنشأ عند قاعدة الجذع جذور كثيرة، يحمل كلٌّ منها تفرّعات أدقّ. كُبّر طرف الجذر لتمييز القلنسوة التي تحميه.',
    source: 'faoPalm',
    references: ['roots'],
    parts: [
      {
        id: 'adventitious', name: 'الجذور العَرَضية', term: 'Adventitious roots', termLang: 'en', en: 'Adventitious roots', fr: 'Racines adventives',
        description: 'جذور تنشأ من عضو مثل الساق. في النخلة ينشأ كثير منها من قاعدة الجذع وينتشر في التربة، فيثبّت الجذع ويحمل تفرّعات تمتصّ الماء والأملاح.',
        source: 'faoPalm',
      },
      {
        id: 'laterals', name: 'الجذور الجانبية', term: 'Radices laterales', en: 'Lateral roots', fr: 'Racines latérales',
        description: 'جذور تتفرّع من جذر أقدم. يوسّع تفرُّعها المساحة التي يصل إليها النبات في التربة، فتزداد فرص حصوله على الماء والأملاح.',
        source: 'roots',
      },
      {
        id: 'rootlets', name: 'التفرّعات الجذرية الدقيقة', term: 'Fine roots', termLang: 'en', en: 'Fine roots', fr: 'Radicelles',
        description: 'جذور رفيعة قصيرة تخرج من جذور أكبر. تلامس حبيبات التربة في مواضع كثيرة، وتؤدي دورًا مهمًا في امتصاص الماء والعناصر المعدنية.',
        source: 'palmStem',
      },
      {
        id: 'root-cap', name: 'قَلَنْسُوة الجذر', term: 'Calyptra', en: 'Root cap', fr: 'Coiffe racinaire',
        description: 'غطاء صغير عند طرف الجذر يحمي الخلايا النامية خلفه، ويساعد الجذر على التقدّم بين حبيبات التربة.',
        source: 'roots',
      },
    ],
  },
  stem: {
    name: 'مقطع في جذع النخلة',
    note: 'تظهر الحزم الوعائية كنقاط في المقطع العرضي، وتزداد كثافتها قرب المحيط. كُبّرت حزمة واحدة لتمييز الخشب واللحاء. تظهر على السطح قواعد السعف القديم وليفه.',
    source: 'palmStem',
    references: ['ksuPalm', 'faoPalm', 'ncpd'],
    parts: [
      {
        id: 'leaf-bases', name: 'الكَرَب (قواعد السَّعف القديمة)', term: 'Persistent leaf bases', termLang: 'en', en: 'Persistent leaf bases', fr: 'Bases foliaires persistantes',
        description: 'أقرب جزء من الورقة إلى الساق. يبقى من قاعدة السعفة بعد جفافها أو تقليمها جزء صلب ظاهر على جذع النخلة يُسمّى الكَرَبة.',
        source: 'ncpd',
      },
      {
        id: 'fibre', name: 'ليف النخلة', term: 'Leaf-sheath fibres', termLang: 'en', en: 'Leaf-sheath fibres', fr: 'Fibres de la gaine foliaire',
        description: 'خيوط متينة من غمد الورقة تبقى بعد جفاف أنسجته الرقيقة. تراها بين الكَرَب على هيئة شبكة ملتفّة حول جذع النخلة.',
        source: 'faoPalm',
      },
      {
        id: 'ground-tissue', name: 'النسيج الأساسي', term: 'Ground tissue', termLang: 'en', en: 'Ground tissue', fr: 'Tissu fondamental',
        description: 'نسيج يملأ الفراغات المحيطة بالحزم الناقلة. تسهم خلاياه في تخزين الماء والمواد الغذائية وتساعد الأنسجة المحيطة بالحزم على تدعيم الجذع.',
        source: 'palmStem',
      },
      {
        id: 'bundles', name: 'الحُزَم الوعائية', term: 'Fasciculi vasculares', en: 'Vascular bundles', fr: 'Faisceaux vasculaires',
        description: 'حُزَم يجاور فيها الخشبُ اللحاءَ، فتنقل الماء والأملاح والسكريات. تمتد داخل الساق، وتظهر نهاياتها كنقاط متناثرة حين تنظر إلى الجذع في مقطع عرضي.',
        source: 'palmStem',
      },
      {
        id: 'xylem', name: 'الخَشب', term: 'Xylema', en: 'Xylem', fr: 'Xylème',
        description: 'نسيج ناقل تصل عبره المياه والأملاح من الجذور إلى الأعضاء العليا. في النخلة تمرّ أوعيته داخل الحزم الوعائية الممتدة في الجذع.',
        source: 'stems',
      },
      {
        id: 'phloem', name: 'اللِّحاء', term: 'Phloema', en: 'Phloem', fr: 'Phloème',
        description: 'نسيج ينقل السكريات من مواضع تصنيعها أو تخزينها إلى الأعضاء التي تحتاجها. بهذه الطريق تصل السكريات من الأوراق إلى الثمار التي تنضج.',
        source: 'stems',
      },
    ],
  },
  leaf: {
    name: 'السَّعفة والخُوص',
    note: 'اتبع السعفة من الغمد العريض عند قاعدتها إلى المحور الذي يحمل الخوص. قرب القاعدة تتحوّر وريقات إلى أشواك. ويمكن رؤية طيّة طويلة في الخوصة.',
    source: 'ksuPalm',
    references: ['faoPalm', 'ncpd'],
    parts: [
      {
        id: 'sheath', name: 'غِمد السَّعفة', term: 'Vagina folii', en: 'Leaf sheath', fr: 'Gaine foliaire',
        description: 'قاعدة متّسعة من الورقة تحيط بالساق وتثبّت الورقة عليها. يصبح جزء من غمد السعفة شبكة من الليف عند جفافه.',
        source: 'faoPalm',
      },
      {
        id: 'petiole', name: 'عُنق السَّعفة', term: 'Petiolus', en: 'Petiole', fr: 'Pétiole',
        description: 'الجزء الذي يصل قاعدة الورقة بنصلها ويحملها. تراه في السعفة بين الغمد عند الجذع وبداية الجزء الحامل للوريقات.',
        source: 'ksuLeaf',
      },
      {
        id: 'rachis', name: 'محور السَّعفة (الجريدة)', term: 'Rachis', en: 'Leaf rachis', fr: 'Rachis foliaire',
        description: 'الدعامة الوسطى لورقة مركّبة ريشية. تمتدّ من العنق إلى الطرف، وتتصل بها الوريقات على الجانبين، وتمرّ داخلها الأنسجة الناقلة.',
        source: 'ksuPalm',
      },
      {
        id: 'pinnae', name: 'الخُوص (الوريقات)', term: 'Pinnae', en: 'Leaflets', fr: 'Folioles',
        description: 'كلّ خوصة وريقة تنتمي إلى سعفة واحدة. تجمع الوريقات الخضراء الضوء لصنع السكريات، وتتوزع على جانبي محور السعفة.',
        source: 'ksuPalm',
      },
      {
        id: 'spines', name: 'الأشواك الورقية', term: 'Acanthophylls', termLang: 'en', en: 'Spine leaflets', fr: 'Folioles épineuses',
        description: 'وريقات تحوّرت إلى أطراف صلبة وحادّة قرب قاعدة السعفة. يبيّن موضعها على المحور العلاقة بينها وبين الخوص الأخضر الذي يليها.',
        source: 'faoPalm',
      },
    ],
  },
  inflorescence: {
    name: 'النَّورة الزهرية المؤنّثة',
    note: 'يحمي غلاف الطلع الأزهار الصغيرة قبل أن ينشقّ. يحمل المحور المتفرّع شماريخ تتوزّع عليها الأزهار، ثم تتدلّى الثمار من الشماريخ بعد الإخصاب.',
    source: 'faoPalm',
    references: ['ksuPalm', 'ksuPollination'],
    parts: [
      {
        id: 'spathe', name: 'غلاف الطَّلع', term: 'Spatha', en: 'Spathe', fr: 'Spathe',
        description: 'ورقة متحوّرة كبيرة تغلّف النورة قبل تفتّحها وتحمي أزهارها الصغيرة. ينشقّ هذا الغلاف طوليًا حين يكتمل نموّ الأزهار.',
        source: 'faoPalm',
      },
      {
        id: 'peduncle', name: 'حامل النَّورة (العُرجون)', term: 'Pedunculus', en: 'Inflorescence stalk', fr: 'Pédoncule de l’inflorescence',
        description: 'الجزء الذي يصل مجموعة الأزهار بالساق ويدعمها. يحمل في النخلة محورًا تتفرّع عنه الشماريخ، ويظلّ متصلًا بالنخلة مع نموّ الثمار.',
        source: 'faoPalm',
      },
      {
        id: 'rachillae', name: 'الشَّماريخ', term: 'Rachillae', en: 'Flower-bearing strands', fr: 'Rachilles',
        description: 'فروع رفيعة من محور النورة تحمل الأزهار على امتدادها. تبقى التمرات متّصلة بالشماريخ في العِذق حتى النضج.',
        source: 'faoPalm',
      },
      {
        id: 'pistillate-flowers', name: 'الأزهار المؤنّثة', term: 'Flores pistillati', en: 'Pistillate flowers', fr: 'Fleurs femelles',
        description: 'أزهار تؤدي فيها أعضاء التأنيث وظيفة التكاثر. عند وصول اللقاح وحدوث الإخصاب، تنمو البويضة إلى بذرة ويتحوّل المبيض المحيط بها إلى ثمرة.',
        source: 'ksuPollination', detail: 'female',
      },
    ],
  },
  female: {
    name: 'زهرة النخلة المؤنّثة',
    note: 'حملت هذه النخلة زهرة مؤنّثة. في وسطها ثلاث كرابل متجاورة، في كل واحدة بويضة. عادةً تكتمل كربلة واحدة وتصبح تمرة ذات بذرة واحدة.',
    source: 'faoPalm',
    references: ['ksuPalm', 'ksuFlower'],
    parts: [
      calyx,
      petals,
      {
        id: 'carpels', name: 'الكَرابِل', term: 'Carpella', en: 'Carpels', fr: 'Carpelles',
        description: 'الكربلة وحدة من أعضاء التأنيث في الزهرة. تضمّ مبيضًا يَحوي البويضات وميسمًا يستقبل اللقاح. تستطيع تمييز ثلاث كرابل متجاورة في زهرة النخلة المؤنّثة.',
        source: 'ksuPollination',
      },
      {
        id: 'stigmas', name: 'المَياسِم', term: 'Stigmata', en: 'Stigmas', fr: 'Stigmates',
        description: 'السطوح التي تستقبل حبوب اللقاح. يمكن أن تنبت حبّة اللقاح المناسبة على الميسم، فيمتدّ منها أنبوب نحو البويضة.',
        source: 'ksuPollination',
      },
      {
        id: 'ovule', name: 'البُويضة', term: 'Ovulum', en: 'Ovule', fr: 'Ovule',
        description: 'بنية صغيرة داخل المبيض تنشأ فيها الخلية البيضية. يعقب الإخصاب نموّ البويضة إلى بذرة، وفي داخلها يتكوّن الجنين.',
        source: 'ksuPollination',
      },
    ],
  },
  male: {
    name: 'زهرة نخلة مذكّرة',
    note: 'هذه زهرة من نخلة مذكّرة مستقلة عن النخلة المثمرة في المشهد. تحيط ثلاث سبلات وثلاث بتلات بستّ أسدية تنتج حبوب اللقاح.',
    source: 'faoPalm',
    references: ['ksuPalm', 'ksuFlower'],
    parts: [
      calyx,
      petals,
      {
        id: 'filaments', name: 'خيوط الأسدية', term: 'Filamenta', en: 'Stamen filaments', fr: 'Filets des étamines',
        description: 'دعامات دقيقة في أعضاء التذكير. يحمل كل خيط مَتكًا عند طرفه، ويكوّن الخيط والمَتك معًا سداة واحدة.',
        source: 'ksuFlower',
      },
      {
        id: 'anthers', name: 'المُتوك', term: 'Antherae', en: 'Anthers', fr: 'Anthères',
        description: 'الأجزاء المنتفخة عند أطراف الأسدية. تتكوّن حبوب اللقاح في أكياس داخل المتك وتتحرّر حين يتفتّح.',
        source: 'ksuFlower',
      },
      {
        id: 'pollen', name: 'حبوب اللِّقاح', term: 'Pollen', en: 'Pollen grains', fr: 'Grains de pollen',
        description: 'حبوب مجهرية تتكوّن في المتوك. إذا وصلت حبّة مناسبة إلى الميسم، ينمو منها أنبوب يوصل الخلايا الذكرية إلى البويضة. كُبّرت الحبوب هنا لرؤيتها.',
        source: 'ksuPollination',
      },
    ],
  },
  fruit: {
    name: 'التمرة من القشرة إلى الجنين',
    note: 'افتح التمرة لتتتبّع جلدها ولُبّها، ثم اكشف القطمير الرقيق حول النواة. عند فتح النواة يظهر الجنين داخل النسيج الغذائي.',
    source: 'faoFruit',
    references: ['fruitFigure', 'ksuPalm'],
    parts: [
      {
        id: 'skin', name: 'قشرة التمرة', term: 'Epicarpium', en: 'Fruit skin', fr: 'Épicarpe',
        description: 'الطبقة الخارجية من جدار الثمرة. تشكّل غطاءً يحدّ من فقد الماء ويحمي الأنسجة الموجودة تحته. تظهر على التمرة جلدًا رقيقًا.',
        source: 'faoFruit',
      },
      {
        id: 'pulp', name: 'اللُّبّ', term: 'Mesocarpium', en: 'Fruit flesh', fr: 'Mésocarpe',
        description: 'النسيج اللحمي من جدار الثمرة. يختزن الماء والمواد الغذائية، وتتراكم فيه السكريات مع نضج التمرة. وهو معظم الجزء الذي نأكله.',
        source: 'faoFruit',
      },
      { ...qitmir, detail: 'qitmir' },
      dateSeed,
      endosperm,
      embryo,
      {
        id: 'calyx', name: 'القِمْع (الكأس الباقية)', term: 'Persistent perianth', termLang: 'en', en: 'Persistent perianth', fr: 'Périanthe persistant',
        description: 'بقيّة من غلاف الزهرة تظلّ عند قاعدة الثمرة بعد نموّها. يظهر القِمع كغطاء صغير عند الموضع الذي تتّصل فيه التمرة بالشِّمراخ.',
        source: 'faoFruit',
      },
    ],
  },
  qitmir: {
    name: 'القطمير حول نواة التمرة',
    note: 'رُفع طرف القطمير عن النواة في هذا التكبير لترى الغشاء الرقيق وسطح النواة البنيّ تحته.',
    source: 'saudiSeedLabels',
    references: ['fruitFigure'],
    parts: [qitmir, dateSeed],
  },
  seed: {
    name: 'مقطع في نواة التمرة',
    note: 'مرّر المؤشر على الأخدود الممتدّ طوليًا. في المقطع العرضي يظهر الجنين قرب السطح المقابل للأخدود، وتملأ معظم البذرة سويداء صلبة. كُبِّر الجنين لتمييزه.',
    source: 'fruitFigure',
    references: ['ksuPalm', 'ksuSeed', 'faoPalm'],
    parts: [
      {
        id: 'seed-coat', name: 'غلاف البذرة', term: 'Testa', en: 'Seed coat', fr: 'Tégument de la graine',
        description: 'غطاء يحمي الجنين والنسيج الغذائي، وينشأ من أغلفة البويضة. وهو الطبقة الخارجية الملاصقة للسويداء حين تفتح نواة التمرة.',
        source: 'ksuSeed',
      },
      {
        id: 'groove', name: 'الأخدود الطولي', term: 'Sulcus', en: 'Longitudinal groove', fr: 'Sillon longitudinal',
        description: 'انخفاض ممتدّ على طول أحد وجهي البذرة. يظهر واضحًا على بطن نواة التمرة، ويساعد موضعه على تمييز هذا الوجه من الوجه الذي يقع الجنين قربه.',
        source: 'fruitFigure',
      },
      endosperm,
      embryo,
    ],
  },
}

export const palmFruit = {
  shortcut: 'افتح ثمرة التمر',
  layers: ['skin', 'pulp', 'membrane', 'date-seed', 'embryo'],
  actions: ['افتح قشرة التمرة', 'اكشف القطمير تحت اللُّبّ', 'ارفع القطمير عن النواة', 'افتح النواة لترى الجنين'],
  titles: [
    'التمرة كاملة. افتح القشرة لاستكشاف ما بداخلها.',
    'انكشفت القشرة وظهر لُبّ التمرة.',
    'ظهر القطمير، وهو الغشاء الفاتح الذي يكسو النواة.',
    'ظهرت النواة، وهي بذرة التمرة الوحيدة.',
    'انفتحت البذرة وظهر الجنين الصغير والسويداء.',
  ],
  references: ['faoFruit', 'fruitFigure', 'saudiSeedLabels', 'fruitFigure', 'fruitFigure'],
  referenceLabels: ['مرجع تركيب التمرة', 'رسم مقطع التمرة', 'صورة القطمير على النواة، ص ٥٧', 'رسم النواة وأخدودها', 'رسم الجنين داخل البذرة'],
}
