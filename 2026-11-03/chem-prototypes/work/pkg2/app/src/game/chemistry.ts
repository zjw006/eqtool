export type TileKind = "atom" | "group" | "molecule";

export interface TokenSpec {
  label: string;
  kind: TileKind;
}

export interface FormulaTarget {
  formula: string;
  recipe: string[];
}

export interface Level {
  id: number;
  chapter: number;
  name: string;
  molecule: string;
  fact: string;
  formulas: FormulaTarget[];
  palette: string[];
}

export const CHAPTERS = [
  { id: 1, name: "生命之源", range: "01—05", color: "blue" },
  { id: 2, name: "酸碱相遇", range: "06—10", color: "red" },
  { id: 3, name: "碳的化学", range: "11—15", color: "green" },
  { id: 4, name: "矿物与金属", range: "16—20", color: "purple" },
  { id: 5, name: "氮的循环", range: "21—25", color: "gray" },
  { id: 6, name: "晶体与结晶水", range: "26—30", color: "crystal" },
] as const;

const atom = (label: string): TokenSpec => ({ label, kind: "atom" });
const group = (label: string): TokenSpec => ({ label, kind: "group" });

export const TOKENS: Record<string, TokenSpec> = {
  H: atom("H"), O: atom("O"), C: atom("C"), Na: atom("Na"), Cl: atom("Cl"),
  N: atom("N"), S: atom("S"), P: atom("P"), Ca: atom("Ca"), K: atom("K"),
  Fe: atom("Fe"), Cu: atom("Cu"), Zn: atom("Zn"), Ba: atom("Ba"), Al: atom("Al"),
  Mn: atom("Mn"),
  OH: group("OH⁻"), COOH: group("COOH"), CO3: group("CO₃²⁻"), SO4: group("SO₄²⁻"),
  NO3: group("NO₃⁻"), NH4: group("NH₄⁺"), NH2: group("NH₂"), MnO4: group("MnO₄⁻"),
  PO4: group("PO₄³⁻"),
  H2O: { label: "H₂O", kind: "molecule" },
};

const f = (formula: string, ...recipe: string[]): FormulaTarget => ({ formula, recipe });

export function starFor(judgements: number, formulaCount: number): 1 | 2 | 3 {
  if (judgements <= formulaCount + 2) return 3;
  if (judgements <= formulaCount + 6) return 2;
  return 1;
}

export function scoreFor(stars: number): number {
  return stars === 3 ? 150 : stars === 2 ? 80 : 30;
}

export const LEVELS: Level[] = [
  { id: 1, chapter: 1, name: "生命之源", molecule: "水", fact: "最常见的溶剂，生命离不开它。", formulas: [f("H₂", "H", "H"), f("O₂", "O", "O"), f("H₂O", "H", "H", "O")], palette: ["H", "O"] },
  { id: 2, chapter: 1, name: "呼吸之火", molecule: "二氧化碳", fact: "光合作用的原料，也是汽水里的气泡。", formulas: [f("CO", "C", "O"), f("CO₂", "C", "O", "O")], palette: ["C", "O", "H"] },
  { id: 3, chapter: 1, name: "食盐", molecule: "氯化钠", fact: "最重要的调味品，也是必需电解质。", formulas: [f("HCl", "H", "Cl"), f("NaCl", "Na", "Cl")], palette: ["H", "Cl", "Na", "O"] },
  { id: 4, chapter: 1, name: "合成氨", molecule: "氨", fact: "现代化肥工业的基础原料。", formulas: [f("N₂", "N", "N"), f("NH₃", "N", "H", "H", "H")], palette: ["N", "H", "O"] },
  { id: 5, chapter: 1, name: "天然气", molecule: "甲烷", fact: "天然气的主要成分，燃烧释放能量。", formulas: [f("O₂", "O", "O"), f("CH₄", "C", "H", "H", "H", "H")], palette: ["C", "H", "O", "N"] },
  { id: 6, chapter: 2, name: "硫的燃烧", molecule: "三氧化硫", fact: "硫酸工业中重要的中间产物。", formulas: [f("SO₂", "S", "O", "O"), f("SO₃", "S", "O", "O", "O")], palette: ["S", "O", "H"] },
  { id: 7, chapter: 2, name: "磷的家族", molecule: "五氧化二磷", fact: "强烈的吸水剂，也是最常见的干燥剂之一。", formulas: [f("PH₃", "P", "H", "H", "H"), f("P₂O₅", "P", "P", "O", "O", "O", "O", "O")], palette: ["P", "H", "O"] },
  { id: 8, chapter: 2, name: "熟石灰", molecule: "氢氧化钙", fact: "可用于刷墙，也能改良酸性土壤。", formulas: [f("CaO", "Ca", "O"), f("Ca(OH)₂", "Ca", "OH", "OH")], palette: ["Ca", "O", "OH", "H"] },
  { id: 9, chapter: 2, name: "苛性钾", molecule: "氢氧化钾", fact: "强碱性物质，可用于制作液体肥皂。", formulas: [f("KCl", "K", "Cl"), f("KOH", "K", "OH")], palette: ["K", "Cl", "OH", "O"] },
  { id: 10, chapter: 2, name: "双氧水", molecule: "过氧化氢", fact: "常用于消毒，分解时会产生氧气泡。", formulas: [f("O₃", "O", "O", "O"), f("H₂O₂", "H", "H", "O", "O")], palette: ["H", "O", "OH"] },
  { id: 11, chapter: 3, name: "酿酒", molecule: "乙醇", fact: "酒精的主要成分，消毒与燃料两用。", formulas: [f("CH₄", "C", "H", "H", "H", "H"), f("C₂H₅OH", "C", "C", "H", "H", "H", "OH")], palette: ["C", "H", "OH", "O"] },
  { id: 12, chapter: 3, name: "酿醋", molecule: "乙酸", fact: "食醋酸味的来源，也叫醋酸。", formulas: [f("CH₃OH", "C", "H", "H", "H", "OH"), f("CH₃COOH", "C", "H", "H", "H", "COOH")], palette: ["C", "H", "OH", "COOH"] },
  { id: 13, chapter: 3, name: "芳香烃", molecule: "苯", fact: "许多塑料、染料与药物的合成起点。", formulas: [f("C₂H₄", "C", "C", "H", "H", "H", "H"), f("C₆H₆", "C", "C", "C", "C", "C", "C")], palette: ["C", "H", "O"] },
  { id: 14, chapter: 3, name: "卤代烃", molecule: "氯甲烷", fact: "曾用于制冷，也是有机合成原料。", formulas: [f("CCl₄", "C", "Cl", "Cl", "Cl", "Cl"), f("CH₃Cl", "C", "H", "H", "H", "Cl")], palette: ["C", "Cl", "H"] },
  { id: 15, chapter: 3, name: "纯碱", molecule: "碳酸钠", fact: "用于食品加工，也是玻璃工业原料。", formulas: [f("NaCl", "Na", "Cl"), f("Na₂CO₃", "Na", "Na", "CO3")], palette: ["Na", "Cl", "CO3", "O"] },
  { id: 16, chapter: 4, name: "铁锈", molecule: "氧化铁", fact: "铁锈的主要成分，也可制成红色颜料。", formulas: [f("CO₂", "C", "O", "O"), f("Fe₂O₃", "Fe", "Fe", "O", "O", "O")], palette: ["Fe", "C", "O"] },
  { id: 17, chapter: 4, name: "孔雀石", molecule: "碱式碳酸铜", fact: "绿色铜锈的主要成分，孔雀石也含它。", formulas: [f("CuO", "Cu", "O"), f("CuCl₂", "Cu", "Cl", "Cl"), f("Cu₂(OH)₂CO₃", "Cu", "Cu", "OH", "OH", "CO3")], palette: ["Cu", "O", "Cl", "OH", "CO3"] },
  { id: 18, chapter: 4, name: "蓝色晶体", molecule: "硫酸铜", fact: "蓝色晶体，可用于配制波尔多液。", formulas: [f("ZnSO₄", "Zn", "SO4"), f("CuSO₄", "Cu", "SO4")], palette: ["Zn", "Cu", "SO4", "O"] },
  { id: 19, chapter: 4, name: "重晶石", molecule: "硫酸钡", fact: "不透明的钡餐可帮助 X 光观察消化道。", formulas: [f("BaCl₂", "Ba", "Cl", "Cl"), f("BaSO₄", "Ba", "SO4")], palette: ["Ba", "Cl", "SO4", "O"] },
  { id: 20, chapter: 4, name: "明矾", molecule: "硫酸铝钾", fact: "传统净水剂，能帮助细小杂质沉降。", formulas: [f("K₂SO₄", "K", "K", "SO4"), f("KAl(SO₄)₂", "K", "Al", "SO4", "SO4")], palette: ["K", "Al", "SO4", "O"] },
  { id: 21, chapter: 5, name: "氮氧化物", molecule: "五氧化二氮", fact: "硝酸的酸酐，与水反应生成硝酸。", formulas: [f("NO", "N", "O"), f("NO₂", "N", "O", "O"), f("N₂O₅", "N", "N", "O", "O", "O", "O", "O")], palette: ["N", "O"] },
  { id: 22, chapter: 5, name: "硝石", molecule: "硝酸钾", fact: "常用化肥，也是黑火药的成分之一。", formulas: [f("HNO₃", "H", "NO3"), f("KNO₃", "K", "NO3")], palette: ["H", "K", "NO3", "O"] },
  { id: 23, chapter: 5, name: "铵盐", molecule: "氯化铵", fact: "可用于电池电解液，也能作为助焊剂。", formulas: [f("NH₃", "N", "H", "H", "H"), f("(NH₄)₂SO₄", "NH4", "NH4", "SO4"), f("NH₄Cl", "NH4", "Cl")], palette: ["N", "H", "NH4", "SO4", "Cl"] },
  { id: 24, chapter: 5, name: "尿素", molecule: "尿素", fact: "含氮量很高的常用氮肥。", formulas: [f("CO₂", "C", "O", "O"), f("NH₃", "N", "H", "H", "H"), f("CO(NH₂)₂", "C", "O", "NH2", "NH2")], palette: ["C", "O", "N", "H", "NH2"] },
  { id: 25, chapter: 5, name: "高锰酸钾", molecule: "高锰酸钾", fact: "紫色消毒剂，实验室中也可用于制氧。", formulas: [f("MnO₂", "Mn", "O", "O"), f("K₂MnO₄", "K", "K", "MnO4"), f("KMnO₄", "K", "MnO4")], palette: ["Mn", "O", "K", "MnO4"] },
  { id: 26, chapter: 6, name: "绿矾", molecule: "七水硫酸亚铁", fact: "古代曾用于染布与净水。H₂O 分子块在此成为原料。", formulas: [f("FeSO₄", "Fe", "SO4"), f("FeSO₄·7H₂O", "Fe", "SO4", "H2O", "H2O", "H2O", "H2O", "H2O")], palette: ["Fe", "SO4", "H2O", "O"] },
  { id: 27, chapter: 6, name: "胆矾", molecule: "五水硫酸铜", fact: "蓝色胆矾加热失去结晶水后变白。", formulas: [f("CuSO₄", "Cu", "SO4"), f("CuSO₄·5H₂O", "Cu", "SO4", "H2O", "H2O", "H2O", "H2O", "H2O")], palette: ["Cu", "SO4", "H2O", "O"] },
  { id: 28, chapter: 6, name: "皓矾", molecule: "七水硫酸锌", fact: "硫酸锌的结晶水合物，曾用于眼药水制剂。", formulas: [f("ZnSO₄", "Zn", "SO4"), f("ZnSO₄·7H₂O", "Zn", "SO4", "H2O", "H2O", "H2O", "H2O", "H2O")], palette: ["Zn", "SO4", "H2O", "O"] },
  { id: 29, chapter: 6, name: "磷灰石", molecule: "磷酸钙", fact: "骨骼与牙齿中重要的磷来源。", formulas: [f("CaCO₃", "Ca", "CO3"), f("Ca(OH)₂", "Ca", "OH", "OH"), f("Ca₃(PO₄)₂", "Ca", "Ca", "Ca", "PO4", "PO4")], palette: ["Ca", "CO3", "OH", "PO4"] },
  { id: 30, chapter: 6, name: "净水之路", molecule: "硫酸铝", fact: "污水处理中的常用絮凝剂，让杂质聚集沉降。", formulas: [f("SO₃", "S", "O", "O", "O"), f("H₂SO₄", "H", "H", "SO4"), f("Al₂(SO₄)₃", "Al", "Al", "SO4", "SO4", "SO4")], palette: ["S", "O", "H", "SO4", "Al"] },
];

export const getLevel = (id: number): Level => LEVELS[Math.max(0, Math.min(LEVELS.length - 1, id - 1))];
export const tokenSpec = (token: string): TokenSpec => TOKENS[token] ?? atom(token);
