import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import doc from '../../../../docs/portionen.md?raw'
import raw from '../../../data/bls/bls-lebensmittel.json'
import { normalize } from '../catalog/normalize'
import { PORTION_TERMS, portionsFor } from '.'

const BLS = new Set((raw as { n: string }[]).map((x) => x.n.trim()))

/** [Name, label, Gramm] der typischen (ersten) Portion; alle Namen stehen so in der eingebauten Liste. */
const BLS_HITS: [string, string, number][] = [
  ['Hühnerei roh', 'Stück', 52],
  ['Hühnerei gekocht', 'Stück', 52],
  ['Hühnerei gebraten ohne Fett (Pfanne)', 'Stück', 52],
  ['Eier gekocht, gesalzen', 'Stück', 52],
  ['Hühnerei Eigelb, roh', 'Stück', 17],
  ['Hühnerei Eiklar, roh', 'Stück', 33],
  ['Weizenbrötchen', 'Stück', 55],
  ['Mehrkornbrötchen', 'Stück', 55],
  ['Roggenmischbrot', 'Scheibe', 50],
  ['Vollkornbrot', 'Scheibe', 50],
  ['Weizenbrot/Weißbrot', 'Scheibe', 29],
  ['Weizentoastbrot/Buttertoastbrot', 'Scheibe', 25],
  ['Roggenvollkornknäckebrot', 'Scheibe', 11],
  ['Apfel roh', 'Stück', 182],
  ['Apfel geschält, roh', 'Stück', 182],
  ['Banane roh', 'Stück', 118],
  ['Birne roh', 'Stück', 178],
  ['Orange roh', 'Stück', 131],
  ['Mandarine roh', 'Stück', 88],
  ['Kiwi roh', 'Stück', 69],
  ['Aprikose roh', 'Stück', 35],
  ['Tomate roh', 'Stück', 123],
  ['Gurke roh', 'Stück', 301],
  ['Karotte/Möhre, roh', 'Stück', 61],
  ['Kartoffel geschält, gekocht', 'Stück', 100],
  ['Speisezwiebel roh', 'Stück', 110],
  ['Gemüsepaprika rot, roh', 'Stück', 150],
  ['Olivenöl', 'EL', 13.5],
  ['Rapsöl/Rüböl', 'EL', 13.5],
  ['Süßrahmbutter', 'EL', 14.2],
  ['Zucker weiß (Raffinadezucker/Weißzucker)', 'TL', 4.2],
  ['Honig', 'EL', 21],
  ['Konfitüre extra', 'EL', 20],
  ['Tomatenmark', 'EL', 16],
  ['Tomatenketchup', 'EL', 17],
  ['Vollmilch frisch, 3,5 % Fett, pasteurisiert', 'Glas', 250],
  ['Joghurt mild, mind. 3,5 % Fett', 'Becher', 180],
  ['Joghurt mild, max. 3,8 % Fett, mit Fruchtzubereitung, gesüßt', 'Becher', 180],
  ['Speisequark Magerstufe, Magerquark < 10 % Fett i. Tr.', 'Packung', 250],
  ['Gouda 48 % Fett i. Tr.', 'Scheibe', 25],
  ['Emmentaler mind. 45 % Fett i. Tr.', 'Scheibe', 28],
  ['Schwein Kochschinken, Kochpökelware', 'Scheibe', 28],
  ['Salami', 'Scheibe', 10],
  ['Wiener Würstchen', 'Stück', 49],
  ['Fleischkäse einfach, fein/Original Bayerischer Leberkäse fein', 'Scheibe', 100],
  ['Schwein Schnitzel (Oberschale) roh', 'Portion roh', 150],
  ['Hähnchen Brustfilet, roh', 'Portion roh', 150],
  ['Reis poliert, roh', 'Portion roh', 60],
  ['Reis poliert, gekocht', 'Portion gekocht', 158],
  ['Teigwaren eifrei, roh', 'Portion roh', 100],
  ['Teigwaren eifrei (mit Salz gekocht)', 'Portion gekocht', 220],
  ['Hafer Flocken', 'Portion', 40],
  ['Müslimischung mit Trockenfrüchten, ungesüßt', 'Portion', 50],
  ['Haselnuss', 'Handvoll', 25],
  ['Milchschokolade', 'Rippe', 20],
  ['Zartbitter-/Halbbitterschokolade', 'Rippe', 20],
  ['Reiswaffeln ungesalzen', 'Stück', 9],
  ['Thunfisch im eigenen Saft, Konserve, abgetropft', 'Dose', 165],
  ['Colagetränk koffeinhaltig', 'Glas', 250],
  ['Kaffee (Getränk)', 'Tasse', 150],
]

/** Eigene Namen und österreichische Begriffe (stehen so nicht in der Liste). */
const OWN_HITS: [string, string, number][] = [
  ['Ei', 'Stück', 52],
  ['Bio Eier M', 'Stück', 52],
  ['Semmel', 'Stück', 55],
  ['Kaisersemmel', 'Stück', 55],
  ['Brötchen', 'Stück', 55],
  ['Schwarzbrot', 'Scheibe', 50],
  ['Toast', 'Scheibe', 25],
  ['Äpfel', 'Stück', 182],
  ['APFEL', 'Stück', 182],
  ['Apfel (Gala)', 'Stück', 182],
  ['Paradeiser', 'Stück', 123],
  ['Tomaten', 'Stück', 123],
  ['Erdäpfel', 'Stück', 100],
  ['Marillen', 'Stück', 35],
  ['Topfen', 'Packung', 250],
  ['Magertopfen', 'Packung', 250],
  ['Quark', 'Packung', 250],
  ['Schlagobers', 'EL', 15],
  ['Joghurt natur 3,6%', 'Becher', 180],
  ['Joghurt mit Erdbeeren', 'Becher', 180],
  ['Milch', 'Glas', 250],
  ['Frankfurter', 'Stück', 49],
  ['Leberkäse', 'Scheibe', 100],
  ['Extrawurst', 'Scheibe', 15],
  ['Apfelsaft', 'Glas', 250],
  ['Eierlikör', 'Stamperl', 20],
  ['Eiernudeln', 'Portion gekocht', 220],
  ['Butterkeks', 'Stück', 5],
  ['Bier', 'Krügerl', 500],
  // nur über die Suchsynonyme bekannt
  ['Kukuruz', 'EL', 20],
  // zwei Begriffe passen: der längere gewinnt
  ['Wurst/Frankfurter Würstel', 'Stück', 49],
  ['Wein', 'Achterl', 125],
]

/** Fallen: Das Grundprodukt steckt im Namen, der Name meint aber etwas anderes ohne bekannte Portion. */
const NO_PORTION = [
  'Eis am Stiel mit Schokolade',
  'Eierspeis',
  'Eiersalat',
  'Apfelstrudel',
  'Apfelstrudel (Mürbeteig)',
  'Apfelkuchen (Rührmasse)',
  'Apfelkompott/Apfelmark, ungesüßt, Konserve',
  'Apfel geschält, getrocknet',
  'Apfelessig',
  'Bananenchips frittiert, gesüßt',
  'Banane getrocknet',
  'Bananenmilch mit Milch 3,5 % Fett',
  'Birne ungesüßt, Konserve, abgetropft',
  'Birne in Fruchtsaft, Konserve, abgetropft',
  'Tomatensuppe gebunden',
  'Tomate getrocknet',
  'Tomate geschält, Konserve',
  'Tomate-Mozzarella (Caprese)',
  'Tomaten gefüllt mit Oliven und Schafskäse überbacken',
  'Gemüsesaft aus Karotte/Möhre',
  'Gemüsesaft aus Speisezwiebel',
  'Karotten-/Möhrenpüree',
  'Karottensalat (roh) mit Essigmarinade',
  'Kartoffelpüree Instantpulver',
  'Kartoffelstärke (Kartoffelmehl)',
  'Gurkensalat mit Essigmarinade',
  'Semmelknödel gekocht',
  'Paniermehl/Semmelbrösel/Semmelmehl',
  'Buttergebäck (Mürbeteig)',
  'Butterschmalz',
  'Milchreis gesüßt, mit Milch 3,5 % Fett und Rosinen, aufgezogen, gebacken',
  'Milchpulver mit hohem Fettgehalt (Sahnepulver, Rahmpulver)',
  'Hühnerei Pulver',
  'Toast mit Ananas, Kochschinken und Käse ("Toast Hawaii") gebacken',
  'Brotfrucht roh',
  'Hafer Flocken, gekocht',
  'Müsli ungesüßt, mit Milch 3,5 % Fett und Fruchtmischung',
  'Thunfisch roh',
  'Zuckererbse roh',
  'Reisnudeln roh',
  'Honigkuchen',
  'Wurstsemmel',
  'Hendl',
  'Grillhähnchen',
  'Käsekuchen',
  'Schokoladensahneeis',
  'Mandelöl-Dressing',
  'Frankfurter Pudding',
  'Butterkekse/Butterplätzchen (Mürbeteig)',
  // Merkmal „mit“ bzw. „im“ erst nach dem Komma: greift nur über die Gericht-Merkmale
  'Himbeeren, im Sirup',
  'Apfel, mit Zimt',
  // „in“ vor dem Komma: kein Gericht-Merkmal, nur die Wörter-Regel
  'Apfel/Birne in Sirup',
  // Verarbeitungsformen
  'Orangensaft, Konzentrat',
  'Apfel, getrocknete Ringe',
  // trockene Hülsenfrüchte: weder Dose noch Beilagenportion
  'Kichererbse reif',
  'Kidneybohne reif',
  'Kidneybohne reif, gekocht',
  // Aufschnitt ist kein Stück Fleisch
  'Putenbrust, Kochpökelware, geräuchert',
  // Konservenregel: gegart oder gefroren ist keine Thunfischdose
  'Thunfisch gegrillt',
  'Thunfisch gekocht',
  'Thunfisch tiefgefroren',
  '',
  '   ',
  '%',
]

/** Falle mit anderer richtiger Portion: nie die des Grundprodukts im Namen. */
const OTHER_PORTION: [string, string, number, string][] = [
  ['Apfelsaft angereichert mit Vitamin C', 'Apfel', 182, 'Glas'],
  ['Eierlikör', 'Ei', 52, 'Stamperl'],
  ['Eierteigwaren roh', 'Ei', 52, 'Portion roh'],
  ['Eiweißpulver', 'Ei', 52, 'Messlöffel'],
  ['Eis', 'Ei', 52, 'Kugel'],
  ['Tomatenmark', 'Tomate', 123, 'EL'],
  ['Kartoffelchips', 'Erdäpfel', 100, 'Portion'],
  ['Milchschokolade', 'Milch', 250, 'Rippe'],
  ['Buttermilch', 'Butter', 14.2, 'Glas'],
  ['Traubensaft', 'Trauben', 125, 'Glas'],
  ['Kürbiskernöl', 'Kürbiskerne', 10, 'EL'],
]

const first = (name: string) => portionsFor(name)[0]

describe('K29: Zuordnung Name → Portion', () => {
  it('die BLS-Namen der Testliste stehen wirklich in der Liste (mindestens 40)', () => {
    expect(BLS_HITS.length).toBeGreaterThanOrEqual(40)
    expect(BLS_HITS.map(([n]) => n).filter((n) => !BLS.has(n))).toEqual([])
  })

  it.each(BLS_HITS)('BLS „%s“ → %s %d g', (name, label, grams) => {
    expect(first(name)).toEqual({ label, grams })
  })

  it.each(OWN_HITS)('eigener Name „%s“ → %s %d g', (name, label, grams) => {
    expect(first(name)).toEqual({ label, grams })
  })

  it.each(NO_PORTION)('Falle „%s“ → keine Portion', (name) => {
    expect(portionsFor(name)).toEqual([])
  })

  it.each(OTHER_PORTION)('„%s“ bekommt nicht die Portion von %s', (name, _base, baseGrams, label) => {
    const got = portionsFor(name)
    expect(got.map((p) => p.grams)).not.toContain(baseGrams)
    expect(got[0]?.label).toBe(label)
  })

  it('Ei: Größe M zuerst, S und L wählbar', () => {
    expect(portionsFor('Ei')).toEqual([
      { label: 'Stück', grams: 52 },
      { label: 'Stück (S)', grams: 44 },
      { label: 'Stück (L)', grams: 60 },
    ])
  })

  it('Reis ohne Zustandsangabe bietet gekocht und roh an, mit Angabe nur das Passende', () => {
    expect(portionsFor('Reis').map((p) => p.label)).toEqual(['Portion gekocht', 'Portion roh'])
    expect(portionsFor('Reis roh').map((p) => p.label)).toEqual(['Portion roh'])
    expect(portionsFor('Reis gekocht').map((p) => p.label)).toEqual(['Portion gekocht'])
  })

  it('liefert nur label und grams und jedes Mal eine neue Liste (Änderungen wirken nicht auf die Daten)', () => {
    const a = portionsFor('Apfel')
    expect(Object.keys(a[0]!)).toEqual(['label', 'grams'])
    a[0]!.grams = 1
    a.push({ label: 'x', grams: 1 })
    expect(portionsFor('Apfel')).toEqual([{ label: 'Stück', grams: 182 }])
  })
})

const labels = (name: string) => portionsFor(name).map((p) => `${p.label} ${p.grams}`)

describe('K29: Konserven', () => {
  it.each([
    ['Zuckermais Konserve, abgetropft', ['EL 20', 'Dose 140']],
    ['Mais', ['EL 20', 'Dose 140']],
    ['Mais gekocht, Konserve', ['EL 20', 'Dose 140']],
    ['Oliven, Konserve, abgetropft', ['Stück 4.4']],
    ['Thunfisch im eigenen Saft, Konserve, abgetropft', ['Dose 165']],
    ['Thunfisch in Öl, Konserve, abgetropft', ['Dose 165']],
    ['Thunfisch', ['Dose 165']],
    ['Frankfurter Würstchen/Schinkenwürstchen, Konserve', ['Stück 49', 'Paar 100']],
    ['Wiener Würstchen Konserve', ['Stück 49', 'Paar 100']],
    ['Kichererbse reif, Konserve, abgetropft', ['Portion 120']],
    ['Kidneybohne reif, Konserve, abgetropft', ['Dose 250']],
  ])('„%s“ → %j', (name, want) => {
    expect(labels(name)).toEqual(want)
  })

  it.each(['Mais roh', 'Zuckermais roh', 'Zuckermais gegrillt', 'Mais gekocht', 'Zuckermais tiefgefroren'])(
    '„%s“ ist keine Dose, der Löffel bleibt',
    (name) => {
      expect(labels(name)).toEqual(['EL 20'])
    },
  )
})

describe('K29: Zusätze mit „mit“ bei Joghurt, Skyr, Trinkjoghurt und Limonade', () => {
  it.each([
    ['Joghurt mit Erdbeeren', 'Becher 180'],
    ['Skyr mit Vanille', 'Becher 180'],
    ['Trinkjoghurt mit Erdbeere', 'Glas 250'],
    ['Limonade mit Zitronengeschmack', 'Glas 250'],
  ])('„%s“ → %s', (name, typical) => {
    expect(labels(name)[0]).toBe(typical)
  })
})

describe('K29: roh, gegart, paniert', () => {
  it.each([
    ['Reis', 'Portion roh 60', 'Portion gekocht 158'],
    ['Nudeln', 'Portion roh 100', 'Portion gekocht 220'],
    ['Couscous', 'Portion roh 60', 'Portion gekocht 157'],
    ['Quinoa', 'Portion roh 60', 'Portion gekocht 185'],
    ['Linsen', 'Portion roh 60', 'Portion gekocht 150'],
    ['Schnitzel', 'Portion roh 150', 'Portion gegart 120'],
    ['Hühnerbrust', 'Portion roh 150', 'Portion gegart 120'],
    ['Faschiertes', 'Portion roh 150', 'Portion gegart 120'],
    ['Lachs', 'Portion roh 150', 'Portion gegart 120'],
    ['Forelle', 'Portion roh 150', 'Portion gegart 120'],
  ])('%s: roh %s, gegart %s', (name, rawPortion, done) => {
    expect(labels(`${name} roh`)).toEqual([rawPortion])
    expect(labels(`${name} tiefgefroren`)).toEqual([rawPortion])
    expect(labels(`${name} gekocht`)).toEqual([done])
    expect(labels(`${name} gegrillt`)).toEqual([done])
    expect(labels(`${name} tiefgefroren, gebraten`)).toEqual([done])
    expect(labels(name)).toEqual([done, rawPortion])
  })

  it('Haferflocken: roh eine Portion, gekocht keine', () => {
    expect(labels('Haferflocken roh')).toEqual(['Portion 40', 'EL 10'])
    expect(labels('Haferflocken gekocht')).toEqual([])
  })

  it.each([
    'Wiener Schnitzel',
    'Wiener Schnitzel gebraten',
    'Schweineschnitzel paniert, gebraten',
    'Putenschnitzel paniert, gebraten',
    'Schwein Schnitzel, paniert, gebraten ohne Fett (Pfanne)',
  ])('„%s“ → paniert 200 g', (name) => {
    expect(labels(name)).toEqual(['Portion paniert 200'])
  })
})

describe('K29: AT-Werte nach dem Review', () => {
  it('Bier: Krügerl 500, Seidel 300, Flasche 330 in dieser Reihenfolge', () => {
    expect(labels('Bier')).toEqual(['Krügerl 500', 'Seidel 300', 'Flasche 330'])
  })

  it.each([
    ['Zwetschke roh', ['Stück 40']],
    ['Aubergine roh', ['Stück 300']],
    ['Kohlrabi roh', ['Stück 200']],
    ['Gemüsepaprika gelb, roh', ['Stück 150']],
    ['Sauerrahm', ['EL 15', 'Becher 200']],
    ['Spargel roh', ['Stange 30', 'Portion 250']],
    ['Weißer Spargel', ['Stange 30', 'Portion 250']],
    ['Spargel grün', ['Stange 16', 'Portion 250']],
    ['Grüner Spargel', ['Stange 16', 'Portion 250']],
    ['Schokolade', ['Rippe 20', 'Stück 5', 'Tafel 100']],
    ['Kaffee', ['Tasse 150']],
    ['Weizentortilla', ['Stück 48']],
  ])('„%s“ → %j', (name, want) => {
    expect(labels(name)).toEqual(want)
  })
})

describe('K29: ganze Lebensmittelliste und Doku', () => {
  it('die Zuordnung aller Namen ist unverändert (bei gewollter Änderung Zahl und Prüfsumme anpassen)', () => {
    const rows = (raw as { n: string }[]).map((x) => {
      const p = portionsFor(x.n.trim())[0]
      return `${x.n.trim()}\t${p ? `${p.label} ${p.grams}` : ''}`
    })
    expect(rows.length).toBe(7090)
    expect(rows.filter((r) => !r.endsWith('\t')).length).toBe(769)
    expect(createHash('sha256').update(rows.join('\n')).digest('hex')).toBe('67dd073ec7b4f8e2a4e5f87b86370d96d05a9a2aa7a5845ee8981a6efe8b10dd')
  })

  it('die Tabelle „Alle Begriffe“ in docs/portionen.md entspricht genau den Daten', () => {
    const table = (doc.split('## Alle Begriffe')[1] ?? '')
      .split(/\r?\n/)
      .filter((l) => l.startsWith('|'))
      .slice(2)
    const fromData = PORTION_TERMS.flatMap((t) =>
      [...new Set([...t.portions, ...(t.cooked ?? []), ...(t.paniert ?? [])])].map(
        (p) => `| ${t.term} | ${p.label} | ${String(p.grams).replace('.', ',')} | ${p.quelle} |`,
      ),
    )
    expect(table).toEqual(fromData)
  })
})

describe('K29: Portionsdaten', () => {
  const lists = PORTION_TERMS.flatMap((t) => [t.portions, ...(t.cooked ? [[...t.cooked, ...t.portions]] : [])])
  const all = PORTION_TERMS.flatMap((t) => [...t.portions, ...(t.cooked ?? []), ...(t.paniert ?? [])])

  it('mindestens 80 Begriffe, jeder nur einmal', () => {
    expect(PORTION_TERMS.length).toBeGreaterThanOrEqual(80)
    expect(new Set(PORTION_TERMS.map((t) => t.term)).size).toBe(PORTION_TERMS.length)
  })

  it('keine Schreibweise gehört zu zwei Begriffen', () => {
    const owner = new Map<string, string>()
    const clashes: string[] = []
    for (const t of PORTION_TERMS)
      for (const f of t.forms.map(normalize)) {
        const other = owner.get(f)
        if (other !== undefined && other !== t.term) clashes.push(`${f}: ${other} / ${t.term}`)
        owner.set(f, t.term)
      }
    expect(clashes).toEqual([])
  })

  it('jede Schreibweise findet ihren eigenen Begriff', () => {
    const wrong = PORTION_TERMS.flatMap((t) =>
      t.forms
        .filter((f) => {
          const want = [...(t.cooked ?? []), ...t.portions].map((p) => `${p.label} ${p.grams}`)
          const got = portionsFor(f).map((p) => `${p.label} ${p.grams}`)
          return got.length === 0 || !got.every((g) => want.includes(g))
        })
        .map((f) => `${t.term}: ${f}`),
    )
    expect(wrong).toEqual([])
  })

  it('Gramm sind endlich, größer 0 und höchstens 2000; Labels nicht leer und nie „g“', () => {
    for (const p of all) {
      expect(Number.isFinite(p.grams), p.label).toBe(true)
      expect(p.grams).toBeGreaterThan(0)
      expect(p.grams).toBeLessThanOrEqual(2000)
      expect(p.label.trim()).toBe(p.label)
      expect(p.label).not.toBe('')
      expect(p.label.toLowerCase()).not.toBe('g')
    }
  })

  it('keine doppelten Labels je Begriff, keine leere Portionsliste', () => {
    for (const t of PORTION_TERMS) expect(t.portions.length, t.term).toBeGreaterThan(0)
    for (const list of lists) expect(new Set(list.map((p) => p.label)).size, list.map((p) => p.label).join()).toBe(list.length)
  })

  it('jede Portion nennt eine FDC-ID mit Zeile oder eine ANNAHME mit Begründung', () => {
    for (const p of all) expect(p.quelle, p.label).toMatch(/^(FDC \d{6} \(.+\)|ANNAHME: .{5,})$/)
  })
})
