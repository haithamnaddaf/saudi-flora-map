// Keys relate a selectable anatomical part to its own or closely related witnesses.
// The ordering selects the first witness on opening its definition.
const parts = {
  tree: { trunk: ['trunk', 'base'], bunches: ['bunch', 'stalk', 'spadix', 'spathe'], fruits: ['rutab', 'bunch', 'nawa'] },
  stem: { fibre: ['spathe'] },
  inflorescence: {
    spathe: ['spathe', 'spadix'], peduncle: ['stalk', 'bunch'], rachillae: ['spadix', 'bunch', 'stalk'],
    'pistillate-flowers': ['spadix', 'spathe'],
  },
  fruit: { skin: ['rutab'], pulp: ['rutab'], membrane: ['qitmir'], 'date-seed': ['nawa', 'qitmir', 'thread', 'pit'] },
  qitmir: { membrane: ['qitmir'], 'date-seed': ['nawa', 'qitmir', 'thread', 'pit'] },
  seed: {
    'seed-coat': ['nawa'], groove: ['thread'], 'date-thread': ['thread'], 'dorsal-pit': ['pit'],
    'cotyledonary-petiole': ['nawa'], embryo: ['nawa'],
  },
}

export function palmWitnesses(species, scene, part) {
  return species === 'palm' ? parts[scene]?.[part] || [] : []
}

const surfaceParts = {
  'date-thread': {
    id: 'date-thread', name: 'الفتيل', term: 'Thread in the seed groove', termLang: 'en',
    en: 'Thread in the seed groove', fr: 'Fil du sillon de la graine',
    description: 'خيط دقيق يستقر في الشق الطولي على بطن نواة التمرة. رُفع طرفه في الرسم كي ترى موضعه وتتبّعه بعينك.',
    source: 'saudiSeedLabels',
  },
  'dorsal-pit': {
    id: 'dorsal-pit', name: 'النقير', term: 'Small depression on the back of the seed', termLang: 'en',
    en: 'Small depression on the back of the seed', fr: 'Petite dépression sur le dos de la graine',
    description: 'نقرة صغيرة على ظهر نواة التمرة، في الوجه المقابل للشق الطولي. تظهر على سطح النواة عند النظر إليها عن قرب.',
    source: 'saudiSeedLabels',
  },
  'cotyledonary-petiole': {
    id: 'cotyledonary-petiole', name: 'عُنق الفلقة', term: 'Cotyledonary petiole', termLang: 'en',
    en: 'Cotyledonary petiole', fr: 'Pétiole cotylédonaire',
    description: 'عند إنبات نخيل التمر، يخرج عُنق الفلقة من النواة ويستطيل نحو التربة. تتكوّن البادرة بعيدًا عن النواة، ويبقى الجزء الماص من الفلقة داخلها يتغذّى من السويداء.',
    source: 'kaustGermination',
  },
}

export const palmSeedViews = {
  section: { label: 'المقطع الداخلي' },
  ventral: { label: 'وجه الشق', ids: ['seed-coat', 'groove', 'date-thread'], note: 'يظهر الشق على طول بطن النواة. تتبّع الخيط الفاتح الذي رُفع طرفه قليلًا عن الشق.' },
  dorsal: { label: 'ظهر النواة', ids: ['seed-coat', 'dorsal-pit'], note: 'في منتصف ظهر النواة تقريبًا نقرة دقيقة. اختر النقير لإضاءة موضعه وقراءة اسمه.' },
  germination: { label: 'بدء الإنبات', ids: ['seed-coat', 'dorsal-pit', 'cotyledonary-petiole'], note: 'يستطيل عُنق الفلقة خارج النواة عند بدء الإنبات. يظهر هنا في مرحلة تسبق ظهور الجذير والورقة الأولى.' },
}

export function palmSeedScene(section, view) {
  const mode = palmSeedViews[view]
  if (!mode?.ids) return section
  const common = section.parts
  return { ...section, name: mode.label, note: mode.note, parts: mode.ids.map(id => surfaceParts[id] || common.find(part => part.id === id)) }
}
