import { palmQuranEntries } from './palm-quran-content.js'
import { buildPalmScene, buildPalmTrunkWitness } from './palm-anatomy-geometry.js'
import { buildPalmWitness } from './palm-witness-geometry.js'
import { createSidrRenderer } from './sidr-renderer.js'
import css from './palm-quran-panel.css?inline'

const phases = {
  closed: ['الغلاف مُغلق', 'يحيط الغلاف بالنَّورة وهي في أول نموّها.'],
  open: ['الغلاف مُنشقّ', 'بعد انشقاق الغلاف تظهر شماريخ الطلع وما تحمله من الأزهار.'],
  fresh: ['العرجون الطريّ', 'الحامل الذي تتفرّع منه شماريخ العِذق.'],
  old: ['العرجون القديم', 'يظهر الحامل بعد جفافه نحيلًا منحنيًا.'],
  bisr: ['بُسر', 'الثمرة مكتملة الحجم، وما زال لُبّها متماسكًا.'],
  rutab: ['رُطَب', 'يبدأ اللين وتغيّر اللون من طرف الثمرة البعيد عن القِمْع.'],
  tamr: ['تَمْر', 'تقلّ رطوبة الثمرة، ويبدو سطحها أكثر تجعّدًا.'],
}
const spathePhases = ['closed', 'open']
const witnesses = {
  trunk: { build: buildPalmTrunkWitness, caption: 'جذع النخلة وعليه آثار قواعد السَّعف.' },
  base: { kind: 'base', start: 'uprooted', caption: 'أسفل الجذع عند أصل النخلة، كما يتّضح بعد اقتلاعها.' },
  spadix: { kind: 'spathe', start: 'open', phases: spathePhases },
  spathe: { kind: 'spathe', start: 'closed', phases: spathePhases },
  bunch: { kind: 'bunch', start: 'whole', caption: 'قِنْو واحد تتدلّى منه التمرات على شماريخه.' },
  stalk: { kind: 'stalk', start: 'old', phases: ['fresh', 'old'] },
  rutab: { kind: 'ripeness', start: 'rutab', phases: ['bisr', 'rutab', 'tamr'] },
  qitmir: { build: () => buildPalmScene('fruit', 2, 'membrane'), caption: 'رُفع طرف الغشاء الرقيق ليظهر سطح النواة تحته.' },
  thread: { build: () => buildPalmScene('seed', 3, 'ventral'), caption: 'بطن النواة. يظهر جانب من الخيط الدقيق مرفوعًا من شقّه.' },
  pit: { build: () => buildPalmScene('seed', 3, 'dorsal'), caption: 'ظهر النواة. تتوسّط سطحها نقرة صغيرة.' },
  nawa: { build: () => buildPalmScene('seed', 3, 'germination'), caption: 'بدء الإنبات. يمتدّ عُنق الفلقة من النواة نحو التربة.' },
}

const number = new Intl.NumberFormat('ar-SA-u-nu-arab', { useGrouping: false })

export function mountPalmQuran(panel, keys) {
  const doc = panel.ownerDocument
  const node = (tag, text = '') => {
    const el = doc.createElement(tag)
    el.textContent = text
    return el
  }
  const button = (text, attribute, value) => {
    const el = node('button', text)
    el.type = 'button'
    el.setAttribute(attribute, value)
    return el
  }
  const link = (label, url, attribute) => {
    const el = node('a', label)
    el.href = url
    el.target = '_blank'
    el.rel = 'noopener noreferrer'
    el.title = label + ' (يفتح في نافذة جديدة)'
    el.setAttribute(attribute, '')
    return el
  }
  panel.innerHTML = `
    <header class="palm-witness-head"><h3 tabindex="-1">في القرآن الكريم</h3>
      <button type="button" data-act="close-quran">العودة إلى الجزء</button></header>
    <div class="palm-witness-nav">
      <div data-related-witnesses role="group" aria-label="ألفاظ مرتبطة بالجزء"></div>
      <label>اختر لفظًا من النخلة<select data-witness-select></select></label>
    </div>
    <div class="palm-witness-study">
      <div class="palm-witness-passage"><h4 data-witness-word></h4><div data-witness-verses></div></div>
      <figure><div class="palm-witness-stage"><canvas data-witness-canvas role="img"></canvas></div>
        <div data-witness-phases role="group" aria-label="أطوار الرسم"></div>
        <figcaption aria-live="polite"></figcaption></figure>
      <div class="palm-witness-copy">
        <p data-witness-meaning></p>
        <details data-interpretations><summary>من كتب التفسير</summary><ul></ul></details>
        <div data-witness-reference></div>
      </div>
    </div>`
  const style = doc.createElement('style')
  style.textContent = css
  panel.prepend(style)
  const get = selector => panel.querySelector(selector)
  const heading = get('h3')
  heading.id = panel.id + '-title'
  panel.setAttribute('aria-labelledby', heading.id)
  const select = get('[data-witness-select]')
  const related = get('[data-related-witnesses]')
  const phaseBar = get('[data-witness-phases]')
  const figure = get('figure')
  const interpretation = get('[data-interpretations]')
  const list = interpretation.querySelector('ul')
  for (const [id, entry] of Object.entries(palmQuranEntries)) {
    const option = node('option', entry.word)
    option.value = id
    select.append(option)
  }
  for (const id of keys) related.append(button(palmQuranEntries[id].word, 'data-witness', id))
  let id, renderer
  function draw(phase) {
    const spec = witnesses[id]
    const caption = phases[phase]?.[1] || spec.caption
    figure.dataset.phase = phase || id
    get('figcaption').textContent = caption
    for (const item of phaseBar.children) item.setAttribute('aria-pressed', String(item.dataset.witnessPhase === phase))
    const canvas = get('[data-witness-canvas]')
    canvas.setAttribute('aria-label', 'رسم نباتي تقريبي. ' + caption)
    try {
      renderer ||= createSidrRenderer(canvas, true)
      renderer.setScene(spec.build ? spec.build() : buildPalmWitness(spec.kind, phase), new Map(), 4)
    } catch {
      // Reading the verses and their references remains possible without canvas.
      renderer?.dispose()
      renderer = null
      get('figcaption').textContent = caption + ' تعذّر رسم التفصيل على هذا الجهاز. يمكنك فتح المرجع المصوّر.'
    }
  }
  function show(key) {
    const entry = palmQuranEntries[key]
    if (!entry || !witnesses[key]) return
    id = select.value = panel.dataset.currentWitness = key
    const spec = witnesses[key]
    get('[data-witness-word]').textContent = entry.word
    related.hidden = keys.length < 2 || !keys.includes(key)
    for (const item of related.children) item.setAttribute('aria-pressed', String(item.dataset.witness === key))
    const verses = get('[data-witness-verses]')
    verses.replaceChildren()
    for (const verse of entry.verses) {
      const row = node('div')
      row.append(node('blockquote', '﴿' + verse.text + '﴾'), link('سورة ' + verse.sura + '، الآية ' + number.format(verse.aya) + ' كاملة',
        'https://quran.ksu.edu.sa/tafseer/katheer/sura' + verse.chapter + '-aya' + verse.aya + '.html', 'data-verse-link'))
      verses.append(row)
    }
    get('[data-witness-meaning]').textContent = entry.meaning
    interpretation.open = false
    list.replaceChildren()
    for (const source of entry.tafsir) {
      const item = node('li')
      const verse = entry.verses.find(v => source.url.endsWith('/sura' + v.chapter + '-aya' + v.aya + '.html'))
      const label = verse && entry.verses.length > 1 ? source.label + '، ' + verse.sura + ' ' + number.format(verse.aya) : source.label
      item.append(link(label, source.url, 'data-tafsir'))
      if (source.summary) item.append(node('p', source.summary))
      list.append(item)
    }
    const reference = get('[data-witness-reference]')
    reference.replaceChildren()
    if (entry.reference) reference.append(link(entry.reference.label, entry.reference.url, 'data-visual-reference'))
    phaseBar.replaceChildren()
    for (const phase of spec.phases || []) phaseBar.append(button(phases[phase][0], 'data-witness-phase', phase))
    phaseBar.hidden = !spec.phases
    draw(spec.start)
  }
  function click(event) {
    const target = event.target.closest('button')
    if (target?.dataset.witness) show(target.dataset.witness)
    else if (target?.dataset.witnessPhase) draw(target.dataset.witnessPhase)
  }
  const change = () => show(select.value)
  panel.addEventListener('click', click)
  select.addEventListener('change', change)
  show(keys[0])
  return {
    focus() {
      heading.focus({ preventScroll: true })
      panel.scrollIntoView({ block: 'start', behavior: 'instant' })
    },
    dispose() {
      renderer?.dispose()
      panel.removeEventListener('click', click)
      select.removeEventListener('change', change)
    },
  }
}
