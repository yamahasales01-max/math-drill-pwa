/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Printer,
  CheckCircle2,
  BrainCircuit,
  Timer,
  Trophy,
  Target,
  ArrowUpCircle,
  History,
  XCircle,
  Check,
  Keyboard,
  Sparkles,
  BarChart3,
  Flame,
  Calendar
} from 'lucide-react';
import 'katex/dist/katex.min.css';
import { InlineMath, BlockMath } from 'react-katex';
import * as d3 from 'd3';

// --- Types ---

type ProblemType = 'arithmetic' | 'algebra' | 'simultaneous' | 'fraction_algebra' | 'prime_factorization' | 'factorization' | 'quadratic' | 'high_school_entrance';

interface Problem {
  id: string;
  type: ProblemType;
  question: string;
  answer: string;
  solution: string[];
  shortcuts?: string[];
  userCorrect?: boolean;
  graphData?: {
    a1: number; b1: number; c1: number;
    a2: number; b2: number; c2: number;
    x: number; y: number;
  };
  // For automatic checking
  expectedValues: {
    val?: string; // For arithmetic/fraction_algebra
    x?: number;   // For algebra/simultaneous
    y?: number;   // For simultaneous
  };
  userInputs: {
    val?: string;
    x?: string;
    y?: string;
  };
}

interface HistoryEntry {
  date: string;
  level: number;
  subLevel: number;
  accuracy: number;
  time: number;
  problemTypes: string[];
  typeResults?: { [type: string]: { correct: number; total: number } };
}

interface UserStats {
  level: number;
  subLevel: number; // 1-10 within each level
  bestTime: number | null; // in seconds
  totalCompleted: number;
  lastAccuracy: number;
  history: HistoryEntry[];
}

// --- Constants ---

const LEVEL_NAMES = ["基礎計算 (四則演算)", "標準レベル (一次方程式)", "難関校対策 (連立・分数)", "発展・中3内容 (因数分解・二次方程式)", "最難関校突破 (お茶の水・湘南等)"];
const LEVEL_PROBLEMS_COUNT = [20, 15, 10, 8, 6]; // レベル別問題数
const LEVEL_TIME_LIMIT     = [300, 360, 420, 480, 480]; // レベル別制限時間(秒)
const SUB_LEVEL_MAX = 10;
const ACCURACY_UP_THRESHOLD = 90;
const ACCURACY_DOWN_THRESHOLD = 70;

// --- Utility Functions ---

const getRandomInt = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const gcd = (a: number, b: number): number => b === 0 ? Math.abs(a) : gcd(b, a % b);
const lcm = (a: number, b: number): number => Math.abs(a * b) / (gcd(a, b) || 1);

const formatFraction = (num: number, den: number): string => {
  if (den === 1) return `${num}`;
  if (den === -1) return `${-num}`;
  const common = gcd(num, den);
  let n = num / common;
  let d = den / common;
  if (d < 0) { n = -n; d = -d; }
  return `\\frac{${n}}{${d}}`;
};

const formatTerm = (coeff: number, variable: string, isFirst: boolean = false): string => {
  if (coeff === 0) return '';
  let sign = coeff > 0 ? (isFirst ? '' : '+') : '-';
  let absCoeff = Math.abs(coeff);
  let coeffStr = (absCoeff === 1 && variable !== '') ? '' : absCoeff.toString();
  return `${sign}${coeffStr}${variable}`;
};

// Normalize and compare fraction/algebra expressions
const normalizeFractionInput = (input: string): string => {
  return input
    .replace(/\s+/g, '')
    .toLowerCase();
};

// --- Problem Generators ---

const generateArithmetic = (id: string, subLevel: number): Problem => {
  const types = ['add', 'sub', 'mul', 'div', 'frac'];
  const type = types[getRandomInt(0, types.length - 1)];

  let question = '';
  let answer = '';
  let solution: string[] = [];
  let shortcuts: string[] = [];
  let expectedVal = '';

  // Scaling ranges based on subLevel (1-10)
  const range = 100 + (subLevel * 100);

  switch (type) {
    case 'add': {
      const a = getRandomInt(10, range);
      const b = getRandomInt(10, range);
      question = `${a} + ${b}`;
      expectedVal = (a + b).toString();
      answer = expectedVal;
      solution = [`筆算で計算します。 $${a} + ${b} = ${answer}$`];
      shortcuts = ["1の位が10になる組み合わせを探すと計算が速くなります。"];
      break;
    }
    case 'sub': {
      const a = getRandomInt(range / 2, range);
      const b = getRandomInt(10, a - 1);
      question = `${a} - ${b}`;
      expectedVal = (a - b).toString();
      answer = expectedVal;
      solution = [`筆算で計算します。 $${a} - ${b} = ${answer}$`];
      shortcuts = ["キリの良い数（100など）を引いてから、引きすぎた分を足し戻すとミスが減ります。"];
      break;
    }
    case 'mul': {
      const a = getRandomInt(11, 20 + subLevel * 8);
      const b = getRandomInt(2, 9 + Math.floor(subLevel / 2));
      question = `${a} \\times ${b}`;
      expectedVal = (a * b).toString();
      answer = expectedVal;
      solution = [`$${a} \\times ${b} = ${answer}$`];
      shortcuts = [`$${a} \\times ${b} = (${a-a%10} + ${a%10}) \\times ${b}$ のように分解して考えると暗算しやすくなります。`];
      break;
    }
    case 'div': {
      const b = getRandomInt(2, 9 + Math.floor(subLevel / 2));
      const ans = getRandomInt(5, 20 + subLevel * 5);
      const a = b * ans;
      question = `${a} \\div ${b}`;
      expectedVal = ans.toString();
      answer = expectedVal;
      solution = [`$${a} \\div ${b} = ${answer}$`];
      shortcuts = ["割る数の何倍が割られる数に近いか、おおよその見当を最初につけましょう。"];
      break;
    }
    case 'frac': {
      const d = getRandomInt(2, 9 + Math.floor(subLevel / 2));
      const n1 = getRandomInt(1, 10 + subLevel);
      const n2 = getRandomInt(1, 10 + subLevel);
      const op = Math.random() > 0.5 ? '+' : '-';
      question = `\\frac{${n1}}{${d}} ${op} \\frac{${n2}}{${d}}`;
      const resN = op === '+' ? n1 + n2 : n1 - n2;
      const common = gcd(resN, d);
      expectedVal = d/common === 1 ? (resN/common).toString() : `${resN/common}/${d/common}`;
      answer = formatFraction(resN, d);
      solution = [`分母が同じなので、分子を計算します。`, `$${n1} ${op} ${n2} = ${resN}$`, `約分が必要な場合は約分します。`];
      shortcuts = ["計算の最後に必ず約分ができるか確認する癖をつけましょう。"];
      break;
    }
  }

  return {
    id,
    type: 'arithmetic',
    question,
    answer,
    solution,
    shortcuts,
    expectedValues: { val: expectedVal },
    userInputs: { val: '' }
  };
};

const generateAlgebra = (id: string, subLevel: number): Problem => {
  // Linear equations: ax + b = c
  const x = getRandomInt(-10 - subLevel, 15 + subLevel);
  const a = getRandomInt(2, 5 + Math.floor(subLevel / 2)) * (Math.random() > 0.5 ? 1 : -1);
  const b = getRandomInt(-20 - subLevel * 2, 20 + subLevel * 2);
  const c = a * x + b;

  const question = `${formatTerm(a, 'x', true)} ${formatTerm(b, '', false)} = ${c}`;
  const solution = [
    `定数項を右辺に移項します。`,
    `$${formatTerm(a, 'x', true)} = ${c} ${formatTerm(-b, '', false)}$`,
    `$${formatTerm(a, 'x', true)} = ${c - b}$`,
    `両辺を $${a}$ で割ります。`,
    `$x = ${x}$`
  ];

  return {
    id,
    type: 'algebra',
    question,
    answer: `x = ${x}`,
    solution,
    shortcuts: ["xの項を左辺、定数項を右辺に集める際、符号のミスに最も注意しましょう。"],
    expectedValues: { x },
    userInputs: { x: '' }
  };
};

const generateSimultaneous = (id: string, subLevel: number, mainLevel: number): Problem => {
  const range = 5 + Math.floor(subLevel / 2) + (mainLevel === 3 ? 5 : 0);
  const x = getRandomInt(-range, range);
  const y = getRandomInt(-range, range);

  const coeffRange = 3 + Math.floor(subLevel / 3);
  let a1 = getRandomInt(1, coeffRange) * (Math.random() > 0.5 ? 1 : -1);
  let b1 = getRandomInt(1, coeffRange) * (Math.random() > 0.5 ? 1 : -1);
  let c1 = a1 * x + b1 * y;

  let a2 = getRandomInt(1, coeffRange) * (Math.random() > 0.5 ? 1 : -1);
  let b2 = getRandomInt(1, coeffRange) * (Math.random() > 0.5 ? 1 : -1);
  if (a1 * b2 === a2 * b1) a2 += 1;
  let c2 = a2 * x + b2 * y;

  let questionLatex = `\\begin{cases} ${formatTerm(a1, 'x', true)} ${formatTerm(b1, 'y')} = ${c1} \\\\[1ex] ${formatTerm(a2, 'x', true)} ${formatTerm(b2, 'y')} = ${c2} \\end{cases}`;

  // Generate fraction coefficients from subLevel 1 in Level 3 (increased difficulty)
  if (mainLevel === 3 && Math.random() > 0.3) {
    const d1 = getRandomInt(2, 3 + Math.floor(subLevel / 4));
    const d2 = getRandomInt(2, 3 + Math.floor(subLevel / 4));
    questionLatex = `\\begin{cases} ${formatFraction(a1, d1)}x ${formatTerm(b1/d1, 'y', false)} = ${formatFraction(c1, d1)} \\\\[1ex] ${formatFraction(a2, d2)}x ${formatTerm(b2/d2, 'y', false)} = ${formatFraction(c2, d2)} \\end{cases}`;
  }

  // Generate step-by-step solution showing elimination method
  const solution = [
    `この連立方程式を加減法で解きます。`,
    `${a1}式と${a2}式を比較して、係数の大きさが小さい方の文字を消去するよう選びます。`,
    `必要に応じて式全体に数をかけて、消したい文字の係数を揃えます。`,
    `一方の式から他方の式を引き（または足し）、1つの文字を消去します。`,
    `残った文字について計算して、その値を求めます。`,
    `その値を元の式に代入して、もう1つの文字を求めます。`,
    `$x = ${x}, y = ${y}$ となります。`
  ];

  return {
    id,
    type: 'simultaneous',
    question: questionLatex,
    answer: `x = ${x}, y = ${y}`,
    solution,
    shortcuts: [
      "係数の絶対値が小さい方の文字を消去するように選ぶと、計算が楽になります。",
      "分数が含まれる場合は、まず分母の最小公倍数を両辺にかけて「分数を払う」のが鉄則です。"
    ],
    graphData: { a1, b1, c1, a2, b2, c2, x, y },
    expectedValues: { x, y },
    userInputs: { x: '', y: '' }
  };
};

const generateFractionAlgebra = (id: string, subLevel: number): Problem => {
  const d1 = getRandomInt(2, 4 + Math.floor(subLevel / 4));
  const d2 = getRandomInt(2, 4 + Math.floor(subLevel / 4));
  const commonDen = lcm(d1, d2);

  const a1 = getRandomInt(-3 - Math.floor(subLevel/3), 3 + Math.floor(subLevel/3)) || 1;
  const b1 = getRandomInt(-3 - Math.floor(subLevel/3), 3 + Math.floor(subLevel/3)) || 1;
  const a2 = getRandomInt(-3 - Math.floor(subLevel/3), 3 + Math.floor(subLevel/3)) || 1;
  const b2 = getRandomInt(-3 - Math.floor(subLevel/3), 3 + Math.floor(subLevel/3)) || 1;

  const op = Math.random() > 0.5 ? '+' : '-';
  const question = `\\frac{${formatTerm(a1, 'x', true)} ${formatTerm(b1, 'y')}}{${d1}} ${op} \\frac{${formatTerm(a2, 'x', true)} ${formatTerm(b2, 'y')}}{${d2}}`;

  const m1 = commonDen / d1;
  const m2 = commonDen / d2;
  const finalA = op === '+' ? (a1 * m1 + a2 * m2) : (a1 * m1 - a2 * m2);
  const finalB = op === '+' ? (b1 * m1 + b2 * m2) : (b1 * m1 - b2 * m2);

  const expectedVal = `${finalA}x${finalB >= 0 ? '+' : ''}${finalB}y/${commonDen}`;

  return {
    id,
    type: 'fraction_algebra',
    question,
    answer: `\\frac{${formatTerm(finalA, 'x', true)} ${formatTerm(finalB, 'y')}}{${commonDen}}`,
    solution: [`分母を $${commonDen}$ に通分して整理すると、$\\frac{${formatTerm(finalA, 'x', true)} ${formatTerm(finalB, 'y')}}{${commonDen}}$ となります。`],
    shortcuts: [
      `分母の最小公倍数 $${commonDen}$ で通分します。`,
      "分子の引き算では、必ずカッコをつけて計算しましょう。例：$-(2x+3y) = -2x-3y$"
    ],
    expectedValues: { val: expectedVal },
    userInputs: { val: '' }
  };
};

const generatePrimeFactorization = (id: string, subLevel: number): Problem => {
  const primes = [2, 3, 5, 7, 11, 13];
  let n = 1;
  const factors: number[] = [];
  const count = 2 + Math.floor(subLevel / 3);
  for (let i = 0; i < count; i++) {
    const p = primes[getRandomInt(0, Math.min(primes.length - 1, subLevel))];
    n *= p;
    factors.push(p);
  }
  factors.sort((a, b) => a - b);

  const counts: {[key: number]: number} = {};
  factors.forEach(f => counts[f] = (counts[f] || 0) + 1);
  const answerParts = Object.entries(counts).map(([p, c]) => c > 1 ? `${p}^${c}` : p);
  const answer = answerParts.join(' \\times ');

  const expectedVal = factors.join(',');

  return {
    id,
    type: 'prime_factorization',
    question: `\\text{素因数分解：} ${n}`,
    answer: `$${answer}$`,
    solution: [`${n} を素数で割っていくと、${factors.join(', ')} となります。`],
    shortcuts: ["小さい素数（2, 3, 5...）から順に割っていきましょう。"],
    expectedValues: { val: expectedVal },
    userInputs: { val: '' }
  };
};

const generateFactorization = (id: string, subLevel: number): Problem => {
  const a = getRandomInt(-10 - subLevel, 10 + subLevel) || 1;
  const b = getRandomInt(-10 - subLevel, 10 + subLevel) || 1;

  const sum = a + b;
  const prod = a * b;

  const question = `x^2 ${formatTerm(sum, 'x', false)} ${formatTerm(prod, '', false)}`;
  const answer = `(x ${formatTerm(a, '', false)})(x ${formatTerm(b, '', false)})`;

  const expectedVal = [a, b].sort((x, y) => x - y).join(',');

  return {
    id,
    type: 'factorization',
    question,
    answer: `$${answer}$`,
    solution: [`和が ${sum}、積が ${prod} となる2つの数を探すと、${a} と ${b} です。`],
    shortcuts: ["積が正なら2数は同符号、負なら異符号です。"],
    expectedValues: { val: expectedVal },
    userInputs: { val: '' }
  };
};

const generateQuadratic = (id: string, subLevel: number): Problem => {
  const a = getRandomInt(-10 - subLevel, 10 + subLevel) || 1;
  const b = getRandomInt(-10 - subLevel, 10 + subLevel) || 1;

  const sum = a + b;
  const prod = a * b;

  const question = `x^2 ${formatTerm(-sum, 'x', false)} ${formatTerm(prod, '', false)} = 0`;
  const answer = `x = ${a}, ${b}`;

  const expectedVal = [a, b].sort((x, y) => x - y).join(',');

  return {
    id,
    type: 'quadratic',
    question,
    answer,
    solution: [`因数分解すると $(x ${formatTerm(-a, '', false)})(x ${formatTerm(-b, '', false)}) = 0$ となります。`],
    shortcuts: ["因数分解ができる場合は、解の公式を使うより圧倒的に速く解けます。"],
    expectedValues: { val: expectedVal },
    userInputs: { val: '' }
  };
};

const generateHighSchoolEntrance = (id: string, subLevel: number): Problem => {
  const patterns = [
    // Pattern 1: (a+b)^2 - (a-b)^2 = 4ab
    () => {
      const a = getRandomInt(10, 50 + subLevel * 5);
      const b = getRandomInt(2, 10 + subLevel);
      const question = `(${a} + ${b})^2 - (${a} - ${b})^2`;
      const expectedVal = (4 * a * b).toString();
      return {
        question,
        expectedVal,
        solution: [`$(a+b)^2 - (a-b)^2 = 4ab$ の公式を利用します。`, `$4 \\times ${a} \\times ${b} = ${expectedVal}$`],
        shortcuts: ["展開せずに、公式 $A^2 - B^2 = (A+B)(A-B)$ を使うと一瞬で解けます。"]
      };
    },
    // Pattern 2: a^2 - b^2 where a+b or a-b is a round number
    () => {
      const base = getRandomInt(50, 200 + subLevel * 10);
      const diff = getRandomInt(1, 5);
      const a = base + diff;
      const b = base - diff;
      const question = `${a}^2 - ${b}^2`;
      const expectedVal = ((a + b) * (a - b)).toString();
      return {
        question,
        expectedVal,
        solution: [`$a^2 - b^2 = (a+b)(a-b)$ を利用します。`, `$(${a}+${b})(${a}-${b}) = ${a+b} \\times ${a-b} = ${expectedVal}$`],
        shortcuts: ["2乗の計算をまともにせず、和と差の積に直すのが鉄則です。"]
      };
    },
    // Pattern 3: Complex fraction calculation (Ochanomizu style)
    () => {
      const a = getRandomInt(2, 5);
      const b = getRandomInt(2, 5);
      const question = `\\frac{1}{1 + \\frac{1}{${a} + \\frac{1}{${b}}}}`;
      const den2 = a * b + 1;
      const num2 = b;
      const den1 = den2 + num2;
      const num1 = den2;
      const expectedVal = `${num1}/${den1}`;
      return {
        question,
        expectedVal,
        solution: [`一番下の分母から順に計算していきます。`, `$\\frac{1}{${a} + \\frac{1}{${b}}} = \\frac{1}{\\frac{${a*b+1}}{${b}}} = \\frac{${b}}{${a*b+1}}$`, `全体を計算して $${expectedVal}$ となります。`],
        shortcuts: ["「繁分数」は下から一段ずつ解消していくのが確実です。"]
      };
    }
  ];

  const pattern = patterns[getRandomInt(0, patterns.length - 1)]();

  return {
    id,
    type: 'high_school_entrance',
    question: pattern.question,
    answer: pattern.expectedVal,
    solution: pattern.solution,
    shortcuts: pattern.shortcuts,
    expectedValues: { val: pattern.expectedVal },
    userInputs: { val: '' }
  };
};

// --- Components ---

/**
 * D3を使った正確なグラフ描画コンポーネント
 */
const GraphVisualizer = ({ data }: { data: NonNullable<Problem['graphData']> }) => {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current) return;

    const width = 300;
    const height = 300;
    const margin = 20;

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    // スケールの設定
    const xRange = [data.x - 5, data.x + 5];
    const yRange = [data.y - 5, data.y + 5];

    const xScale = d3.scaleLinear()
      .domain(xRange)
      .range([margin, width - margin]);

    const yScale = d3.scaleLinear()
      .domain(yRange)
      .range([height - margin, margin]);

    // 軸の描画
    const xAxis = d3.axisBottom(xScale).ticks(5);
    const yAxis = d3.axisLeft(yScale).ticks(5);

    svg.append("g")
      .attr("transform", `translate(0, ${yScale(0)})`)
      .call(xAxis)
      .attr("opacity", 0.3);

    svg.append("g")
      .attr("transform", `translate(${xScale(0)}, 0)`)
      .call(yAxis)
      .attr("opacity", 0.3);

    // 直線 1: a1x + b1y = c1 => y = (-a1x + c1) / b1
    const line1 = d3.line<number>()
      .x(d => xScale(d))
      .y(d => yScale((-data.a1 * d + data.c1) / data.b1));

    svg.append("path")
      .datum(xRange)
      .attr("fill", "none")
      .attr("stroke", "#3b82f6")
      .attr("stroke-width", 2)
      .attr("d", line1);

    // 直線 2: a2x + b2y = c2 => y = (-a2x + c2) / b2
    const line2 = d3.line<number>()
      .x(d => xScale(d))
      .y(d => yScale((-data.a2 * d + data.c2) / data.b2));

    svg.append("path")
      .datum(xRange)
      .attr("fill", "none")
      .attr("stroke", "#ef4444")
      .attr("stroke-width", 2)
      .attr("d", line2);

    // 交点の描画
    svg.append("circle")
      .attr("cx", xScale(data.x))
      .attr("cy", yScale(data.y))
      .attr("r", 5)
      .attr("fill", "#10b981")
      .attr("stroke", "white")
      .attr("stroke-width", 2);

    svg.append("text")
      .attr("x", xScale(data.x) + 10)
      .attr("y", yScale(data.y) - 10)
      .attr("font-size", "12px")
      .attr("font-weight", "bold")
      .text(`(${data.x}, ${data.y})`);

  }, [data]);

  return (
    <div className="flex flex-col items-center bg-zinc-50 p-4 rounded-2xl border border-zinc-200">
      <p className="text-xs font-bold text-zinc-400 mb-2 uppercase tracking-widest">Visual Analysis</p>
      <svg ref={svgRef} width={300} height={300} className="overflow-visible" />
      <div className="flex gap-4 mt-4 text-xs font-medium">
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 bg-blue-500 rounded-full" />
          <span>直線 1</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 bg-red-500 rounded-full" />
          <span>直線 2</span>
        </div>
        <div className="flex items-center gap-1">
          <div className="w-3 h-3 bg-emerald-500 rounded-full" />
          <span>交点</span>
        </div>
      </div>
    </div>
  );
};

interface ProblemCardProps {
  key?: React.Key;
  problem: Problem;
  index: number;
  onInputChange: (id: string, field: string, value: string) => void;
  isFinished: boolean;
  onKeyDown: (e: React.KeyboardEvent, index: number) => void;
}

const ProblemCard = ({
  problem,
  index,
  onInputChange,
  isFinished,
  onKeyDown
}: ProblemCardProps) => {
  const [showSolution, setShowSolution] = useState(false);
  const [katexPreview, setKatexPreview] = useState('');
  const inputRef = React.useRef<HTMLInputElement>(null);

  // Real-time KaTeX preview for fraction_algebra inputs
  const handleFractionInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    onInputChange(problem.id, 'val', value);

    // Generate preview
    if (value && problem.type === 'fraction_algebra') {
      setKatexPreview(value);
    } else {
      setKatexPreview('');
    }
  };

  const renderInputs = () => {
    if (problem.type === 'arithmetic' || problem.type === 'fraction_algebra' || problem.type === 'prime_factorization' || problem.type === 'factorization' || problem.type === 'quadratic' || problem.type === 'high_school_entrance') {
      let placeholder = '答えを入力';
      if (problem.type === 'fraction_algebra') placeholder = '例: 2x+3y/6';
      if (problem.type === 'prime_factorization') placeholder = '例: 2^2 * 3';
      if (problem.type === 'factorization') placeholder = '例: (x+2)(x+3)';
      if (problem.type === 'quadratic') placeholder = '例: 2, 3';
      if (problem.type === 'high_school_entrance') placeholder = '答えを入力';

      return (
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-zinc-400">Ans:</span>
            <div className="relative flex-1 max-w-[200px]">
              <input
                ref={inputRef}
                type="text"
                data-index={index}
                value={problem.userInputs.val}
                onChange={problem.type === 'fraction_algebra' ? handleFractionInputChange : (e) => onInputChange(problem.id, 'val', e.target.value)}
                onKeyDown={(e) => onKeyDown(e, index)}
                disabled={isFinished}
                placeholder={placeholder}
                className="w-full px-4 py-2 border-2 border-zinc-200 rounded-xl text-base font-medium focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900 transition-all bg-white"
              />
            </div>
          </div>
          {katexPreview && problem.type === 'fraction_algebra' && (
            <div className="ml-12 p-2 bg-zinc-50 rounded-lg border border-zinc-100 text-sm">
              <p className="text-xs text-zinc-400 mb-1">Preview:</p>
              <div className="text-base">
                <InlineMath math={katexPreview} />
              </div>
            </div>
          )}
        </div>
      );
    }
    if (problem.type === 'algebra') {
      return (
        <div className="flex items-center gap-2">
          <span className="text-sm font-bold text-zinc-400">x =</span>
          <div className="relative flex-1 max-w-[100px]">
            <input
              ref={inputRef}
              type="text"
              data-index={index}
              value={problem.userInputs.x}
              onChange={(e) => onInputChange(problem.id, 'x', e.target.value)}
              onKeyDown={(e) => onKeyDown(e, index)}
              disabled={isFinished}
              placeholder="?"
              className="w-full px-4 py-2 border-2 border-zinc-200 rounded-xl text-base font-medium focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900 transition-all bg-white"
            />
          </div>
        </div>
      );
    }
    if (problem.type === 'simultaneous') {
      return (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-zinc-400 w-6">x =</span>
            <div className="relative flex-1 max-w-[100px]">
              <input
                ref={inputRef}
                type="text"
                data-index={index * 2}
                value={problem.userInputs.x}
                onChange={(e) => onInputChange(problem.id, 'x', e.target.value)}
                onKeyDown={(e) => onKeyDown(e, index * 2)}
                disabled={isFinished}
                placeholder="?"
                className="w-full px-4 py-2 border-2 border-zinc-200 rounded-xl text-base font-medium focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900 transition-all bg-white"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-zinc-400 w-6">y =</span>
            <div className="relative flex-1 max-w-[100px]">
              <input
                type="text"
                data-index={index * 2 + 1}
                value={problem.userInputs.y}
                onChange={(e) => onInputChange(problem.id, 'y', e.target.value)}
                onKeyDown={(e) => onKeyDown(e, index * 2 + 1)}
                disabled={isFinished}
                placeholder="?"
                className="w-full px-4 py-2 border-2 border-zinc-200 rounded-xl text-base font-medium focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900 transition-all bg-white"
              />
            </div>
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div
      onClick={() => !isFinished && inputRef.current?.focus()}
      className={`bg-white border-2 rounded-2xl overflow-hidden shadow-sm transition-all duration-200 cursor-pointer hover:shadow-md ${
      isFinished ? (problem.userCorrect ? 'border-emerald-200 bg-emerald-50/30' : 'border-rose-200 bg-rose-50/30') : 'border-zinc-200'
    }`}>
      <div className="p-5">
        <div className="flex justify-between items-start mb-4">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-zinc-900 text-white text-sm font-bold">
            {index + 1}
          </span>
          {isFinished && (
            <div className={`flex items-center gap-1 text-xs font-bold uppercase tracking-widest ${problem.userCorrect ? 'text-emerald-600' : 'text-rose-600'}`}>
              {problem.userCorrect ? <Check size={14} /> : <XCircle size={14} />}
              <span>{problem.userCorrect ? 'Correct' : 'Incorrect'}</span>
            </div>
          )}
        </div>

        <div className="py-6 flex justify-center text-xl min-h-[120px] items-center">
          <BlockMath math={problem.question} />
        </div>

        <div className="mb-4">
          {renderInputs()}
        </div>

        <button
          onClick={() => setShowSolution(!showSolution)}
          className="w-full flex items-center justify-between py-2 px-4 bg-zinc-50 rounded-lg text-sm font-medium text-zinc-600 hover:bg-zinc-100 transition-colors"
        >
          <span>{showSolution ? '解説を隠す' : '答えと解説を見る'}</span>
          {showSolution ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>

        <AnimatePresence>
          {showSolution && problem.graphData && (
            <div className="mt-8">
              <GraphVisualizer data={problem.graphData} />
            </div>
          )}

          {showSolution && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="pt-4 border-t border-zinc-100 mt-4 space-y-3">
                <div className="bg-white p-3 rounded-lg border border-zinc-100">
                  <p className="text-[10px] font-bold text-zinc-400 mb-1 uppercase tracking-widest">正解</p>
                  <div className="text-lg font-bold text-zinc-900">
                    <InlineMath math={problem.answer} />
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2">解き方の手順</p>
                </div>
                <ul className="space-y-2">
                  {problem.solution.map((step, i) => (
                    <li key={i} className="text-sm text-zinc-600 flex gap-2">
                      <span className="text-zinc-300 font-mono">0{i+1}</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
                {problem.shortcuts && problem.shortcuts.length > 0 && (
                  <div className="bg-amber-50/50 p-3 rounded-lg border border-amber-100 mt-3">
                    <p className="text-[10px] font-bold text-amber-600 mb-2 uppercase tracking-widest flex items-center gap-1">
                      <BrainCircuit size={12} />
                      ショートカット・ミス防止のコツ
                    </p>
                    <ul className="space-y-1.5">
                      {problem.shortcuts.map((tip, i) => (
                        <li key={i} className="text-xs text-amber-800 flex gap-2">
                          <span className="text-amber-400">•</span>
                          <span>{tip}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};


// --- Analytics Section Component ---

interface AnalyticsSectionProps {
  stats: UserStats;
  formatTime: (seconds: number) => string;
}

const AnalyticsSection: React.FC<AnalyticsSectionProps> = ({ stats, formatTime }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const problemTypeMap: { [key: string]: string } = {
    arithmetic: '四則演算',
    algebra: '一次方程式',
    simultaneous: '連立方程式',
    fraction_algebra: '分数・文字式',
    prime_factorization: '素因数分解',
    factorization: '因数分解',
    quadratic: '二次方程式',
    high_school_entrance: '難関校問題'
  };

  // A. 連続日数とサマリーカード
  const getStreakDays = () => {
    if (stats.history.length === 0) return 0;
    const today = new Date().toISOString().split('T')[0];
    const dates = stats.history.map(h => h.date.split('T')[0]);
    const uniqueDates = Array.from(new Set(dates)).sort().reverse();
    
    if (uniqueDates[0] !== today) return 0;
    
    let streak = 1;
    for (let i = 1; i < uniqueDates.length; i++) {
      const curr = new Date(uniqueDates[i]);
      const prev = new Date(uniqueDates[i - 1]);
      const diffDays = Math.floor((prev.getTime() - curr.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        streak++;
      } else {
        break;
      }
    }
    return streak;
  };

  const getThisWeekStats = () => {
    const today = new Date();
    const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thisWeek = stats.history.filter(h => {
      const d = new Date(h.date);
      return d >= weekAgo && d <= today;
    });
    
    return {
      count: thisWeek.length,
      avgAccuracy: thisWeek.length > 0 
        ? Math.round(thisWeek.reduce((sum, h) => sum + h.accuracy, 0) / thisWeek.length)
        : 0
    };
  };

  const streak = getStreakDays();
  const thisWeek = getThisWeekStats();

  // B. 日別推移グラフ
  useEffect(() => {
    if (!svgRef.current || stats.history.length === 0) return;

    const last14Days: { date: string; accuracy: number; time: number; count: number }[] = [];
    const historyByDate: { [date: string]: { accuracy: number[]; time: number[] } } = {};

    stats.history.forEach(entry => {
      const date = entry.date.split('T')[0];
      if (!historyByDate[date]) {
        historyByDate[date] = { accuracy: [], time: [] };
      }
      historyByDate[date].accuracy.push(entry.accuracy);
      historyByDate[date].time.push(entry.time);
    });

    const sortedDates = Object.keys(historyByDate).sort();
    const last14 = sortedDates.slice(Math.max(0, sortedDates.length - 14));
    
    last14.forEach(date => {
      const data = historyByDate[date];
      last14Days.push({
        date,
        accuracy: Math.round(data.accuracy.reduce((a, b) => a + b, 0) / data.accuracy.length),
        time: Math.round(data.time.reduce((a, b) => a + b, 0) / data.time.length),
        count: data.accuracy.length
      });
    });

    if (last14Days.length === 0) return;

    const margin = { top: 20, right: 40, bottom: 30, left: 60 };
    const width = 600 - margin.left - margin.right;
    const height = 280 - margin.top - margin.bottom;

    d3.select(svgRef.current).selectAll("*").remove();

    const svg = d3.select(svgRef.current)
      .attr('viewBox', `0 0 600 280`)
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const xScale = d3.scaleBand()
      .domain(last14Days.map(d => d.date))
      .range([0, width])
      .padding(0.5);

    const yScaleAccuracy = d3.scaleLinear()
      .domain([0, 100])
      .range([height, 0]);

    const yScaleTime = d3.scaleLinear()
      .domain([0, d3.max(last14Days, d => d.time) as number || 300])
      .range([height, 0]);

    // Bars for time
    svg.selectAll('.bar')
      .data(last14Days)
      .enter()
      .append('rect')
      .attr('class', 'bar')
      .attr('x', d => xScale(d.date) as number)
      .attr('y', d => yScaleTime(d.time))
      .attr('width', xScale.bandwidth())
      .attr('height', d => height - yScaleTime(d.time))
      .attr('fill', '#d4d4d8')
      .attr('opacity', 0.6);

    // Line for accuracy
    const line = d3.line<typeof last14Days[0]>()
      .x(d => xScale(d.date)! + xScale.bandwidth() / 2)
      .y(d => yScaleAccuracy(d.accuracy));

    svg.append('path')
      .datum(last14Days)
      .attr('fill', 'none')
      .attr('stroke', '#10b981')
      .attr('stroke-width', 3)
      .attr('d', line);

    svg.selectAll('.dot')
      .data(last14Days)
      .enter()
      .append('circle')
      .attr('cx', d => xScale(d.date)! + xScale.bandwidth() / 2)
      .attr('cy', d => yScaleAccuracy(d.accuracy))
      .attr('r', 5)
      .attr('fill', '#10b981');

    // X-axis
    svg.append('g')
      .attr('transform', `translate(0,${height})`)
      .call(d3.axisBottom(xScale))
      .style('font-size', '12px');

    // Y-axis (left - accuracy)
    svg.append('g')
      .call(d3.axisLeft(yScaleAccuracy))
      .style('font-size', '12px');

    // Y-axis label (left)
    svg.append('text')
      .attr('transform', 'rotate(-90)')
      .attr('y', 0 - margin.left)
      .attr('x', 0 - (height / 2))
      .attr('dy', '1em')
      .style('text-anchor', 'middle')
      .style('font-size', '12px')
      .style('fill', '#10b981')
      .text('正答率(%)');

    // Y-axis (right - time)
    svg.append('g')
      .attr('transform', `translate(${width},0)`)
      .call(d3.axisRight(yScaleTime))
      .style('font-size', '12px');

    // Y-axis label (right)
    svg.append('text')
      .attr('transform', 'rotate(90)')
      .attr('y', 0 - width - margin.right)
      .attr('x', height / 2)
      .attr('dy', '1em')
      .style('text-anchor', 'middle')
      .style('font-size', '12px')
      .style('fill', '#d4d4d8')
      .text('平均タイム(秒)');
  }, [stats.history]);

  // C. レベル到達履歴
  const getLevelHistory = () => {
    const history: { date: string; before: string; after: string; change: 'up' | 'down' | 'same' }[] = [];
    
    for (let i = 1; i < stats.history.length; i++) {
      const prev = stats.history[i - 1];
      const curr = stats.history[i];
      
      if (prev.level !== curr.level || prev.subLevel !== curr.subLevel) {
        const change = (curr.level > prev.level || (curr.level === prev.level && curr.subLevel > prev.subLevel)) ? 'up' : 'down';
        history.push({
          date: curr.date.split('T')[0],
          before: `Lv ${prev.level}-${prev.subLevel}`,
          after: `Lv ${curr.level}-${curr.subLevel}`,
          change
        });
      }
    }
    
    return history.slice(-10).reverse();
  };

  const levelHistory = getLevelHistory();

  // D. 苦手分野の傾向
  const getWeakAreas = () => {
    const typeStats: { type: string; correct: number; total: number }[] = [];
    
    stats.history.forEach(entry => {
      if (entry.typeResults) {
        Object.entries(entry.typeResults).forEach(([type, result]) => {
          const existing = typeStats.find(t => t.type === type);
          if (existing) {
            existing.correct += result.correct;
            existing.total += result.total;
          } else {
            typeStats.push({ type, correct: result.correct, total: result.total });
          }
        });
      }
    });

    return typeStats
      .map(t => ({
        ...t,
        accuracy: t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0,
        label: problemTypeMap[t.type] || t.type
      }))
      .sort((a, b) => a.accuracy - b.accuracy)
      .slice(0, 8);
  };

  const weakAreas = getWeakAreas();

  if (stats.history.length === 0) {
    return (
      <section className="mt-12 p-8 bg-white border-2 border-zinc-200 rounded-3xl shadow-sm">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-2xl bg-zinc-900 text-white flex items-center justify-center">
            <BarChart3 size={24} />
          </div>
          <div>
            <h2 className="text-xl font-bold tracking-tight">分析レポート</h2>
            <p className="text-zinc-400 text-sm">ドリル完了により自動で更新されます</p>
          </div>
        </div>
        <div className="text-center py-12">
          <p className="text-zinc-400">ドリルを完了すると分析レポートが表示されます</p>
        </div>
      </section>
    );
  }

  return (
    <section className="mt-12 p-8 bg-white border-2 border-zinc-200 rounded-3xl shadow-sm">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-12 h-12 rounded-2xl bg-zinc-900 text-white flex items-center justify-center">
          <BarChart3 size={24} />
        </div>
        <div>
          <h2 className="text-xl font-bold tracking-tight">分析レポート</h2>
          <p className="text-zinc-400 text-sm">学習進捗の分析とアドバイス</p>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <div className="p-6 bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200 rounded-2xl">
          <div className="flex items-center gap-3 mb-2">
            <Flame size={24} className="text-amber-600" />
            <span className="text-sm font-bold text-zinc-600">連続日数</span>
          </div>
          <p className="text-3xl font-bold text-amber-700">{streak}日</p>
        </div>
        <div className="p-6 bg-gradient-to-br from-blue-50 to-cyan-50 border border-blue-200 rounded-2xl">
          <div className="flex items-center gap-3 mb-2">
            <Calendar size={24} className="text-blue-600" />
            <span className="text-sm font-bold text-zinc-600">今週のドリル</span>
          </div>
          <p className="text-3xl font-bold text-blue-700">{thisWeek.count}回</p>
        </div>
        <div className="p-6 bg-gradient-to-br from-emerald-50 to-green-50 border border-emerald-200 rounded-2xl">
          <div className="flex items-center gap-3 mb-2">
            <CheckCircle2 size={24} className="text-emerald-600" />
            <span className="text-sm font-bold text-zinc-600">今週の平均</span>
          </div>
          <p className="text-3xl font-bold text-emerald-700">{thisWeek.avgAccuracy}%</p>
        </div>
      </div>

      {/* Daily Trend Chart */}
      <div className="mb-8">
        <h3 className="font-bold text-lg mb-4 text-zinc-900">直近14日の推移</h3>
        <svg ref={svgRef} className="w-full border border-zinc-200 rounded-2xl bg-white"></svg>
      </div>

      {/* Level History */}
      {levelHistory.length > 0 && (
        <div className="mb-8">
          <h3 className="font-bold text-lg mb-4 text-zinc-900">レベル到達履歴</h3>
          <div className="space-y-3">
            {levelHistory.map((item, idx) => (
              <div key={idx} className="flex items-center gap-4 p-4 bg-zinc-50 rounded-2xl border border-zinc-200">
                <span className="text-xs text-zinc-500 font-mono">{item.date}</span>
                <span className="text-sm font-bold text-zinc-700">{item.before}</span>
                <span className={`text-lg font-bold ${item.change === 'up' ? 'text-emerald-600' : 'text-rose-600'}`}>
                  {item.change === 'up' ? '↑' : '↓'}
                </span>
                <span className="text-sm font-bold text-zinc-700">{item.after}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Weak Areas */}
      {weakAreas.length > 0 && (
        <div>
          <h3 className="font-bold text-lg mb-4 text-zinc-900">苦手分野の傾向</h3>
          <div className="space-y-3">
            {weakAreas.map((area, idx) => (
              <div key={idx} className="space-y-1">
                <div className="flex justify-between items-center text-sm">
                  <span className="font-semibold text-zinc-700">{area.label}</span>
                  <span className={`font-bold ${area.accuracy >= 80 ? 'text-emerald-600' : area.accuracy >= 60 ? 'text-amber-600' : 'text-rose-600'}`}>
                    {area.accuracy}%
                  </span>
                </div>
                <div className="w-full bg-zinc-200 rounded-full h-2">
                  <div
                    className={`h-2 rounded-full transition-all ${
                      area.accuracy >= 80 ? 'bg-emerald-600' : area.accuracy >= 60 ? 'bg-amber-600' : 'bg-rose-600'
                    }`}
                    style={{ width: `${area.accuracy}%` }}
                  ></div>
                </div>
                <p className="text-xs text-zinc-500">{area.correct}/{area.total}問正解</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};


export default function App() {
  const [stats, setStats] = useState<UserStats>(() => {
    const saved = localStorage.getItem('math_drill_stats_v2');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.subLevel === undefined) parsed.subLevel = 1;
      if (!parsed.history) parsed.history = [];
      return parsed;
    }
    return { level: 1, subLevel: 1, bestTime: null, totalCompleted: 0, lastAccuracy: 0, history: [] };
  });

  const [problems, setProblems] = useState<Problem[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [isFinished, setIsFinished] = useState(false);
  const [lastLevelChange, setLastLevelChange] = useState<'up' | 'down' | 'stay' | null>(null);

  // Timer logic
  useEffect(() => {
    let interval: number;
    if (startTime && !isFinished) {
      interval = window.setInterval(() => {
        setElapsed(Math.floor((Date.now() - startTime) / 1000));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [startTime, isFinished]);

  const generateDrill = useCallback(() => {
    setIsGenerating(true);
    setIsFinished(false);
    setElapsed(0);
    setStartTime(null);

    setTimeout(() => {
      const newProblems: Problem[] = [];
      const problemsCount = LEVEL_PROBLEMS_COUNT[stats.level - 1];
      for (let i = 0; i < problemsCount; i++) {
        if (stats.level === 1) {
          newProblems.push(generateArithmetic(`p-${i}-${Date.now()}`, stats.subLevel));
        } else if (stats.level === 2) {
          const type = Math.random() > 0.5 ? 'algebra' : 'simultaneous';
          if (type === 'algebra') {
            newProblems.push(generateAlgebra(`p-${i}-${Date.now()}`, stats.subLevel));
          } else {
            newProblems.push(generateSimultaneous(`p-${i}-${Date.now()}`, stats.subLevel, 2));
          }
        } else if (stats.level === 3) {
          const type = Math.random() > 0.5 ? 'simultaneous' : 'fraction_algebra';
          if (type === 'simultaneous') {
            newProblems.push(generateSimultaneous(`p-${i}-${Date.now()}`, stats.subLevel, 3));
          } else {
            newProblems.push(generateFractionAlgebra(`p-${i}-${Date.now()}`, stats.subLevel));
          }
        } else if (stats.level === 4) {
          const rand = Math.random();
          if (rand < 0.3) {
            newProblems.push(generatePrimeFactorization(`p-${i}-${Date.now()}`, stats.subLevel));
          } else if (rand < 0.65) {
            newProblems.push(generateFactorization(`p-${i}-${Date.now()}`, stats.subLevel));
          } else {
            newProblems.push(generateQuadratic(`p-${i}-${Date.now()}`, stats.subLevel));
          }
        } else {
          newProblems.push(generateHighSchoolEntrance(`p-${i}-${Date.now()}`, stats.subLevel));
        }
      }
      setProblems(newProblems);
      setIsGenerating(false);
      setStartTime(Date.now());
    }, 600);
  }, [stats.level, stats.subLevel]);

  useEffect(() => {
    generateDrill();
  }, [generateDrill]);

  const handleInputChange = (id: string, field: string, value: string) => {
    setProblems(prev => prev.map(p => {
      if (p.id === id) {
        return {
          ...p,
          userInputs: { ...p.userInputs, [field]: value }
        };
      }
      return p;
    }));
  };

  const checkAnswers = () => {
    const checkedProblems = problems.map(p => {
      let isCorrect = false;
      if (p.type === 'arithmetic' || p.type === 'high_school_entrance') {
        const userVal = p.userInputs.val?.replace(/\s+/g, '').toLowerCase();
        const expectedVal = p.expectedValues.val?.replace(/\s+/g, '').toLowerCase();
        isCorrect = userVal === expectedVal;
      } else if (p.type === 'fraction_algebra') {
        // Normalize both for comparison
        const userVal = normalizeFractionInput(p.userInputs.val || '');
        const expectedVal = normalizeFractionInput(p.expectedValues.val || '');
        isCorrect = userVal === expectedVal;
      } else if (p.type === 'prime_factorization') {
        // Normalize user input: e.g. "2,2,3" or "2*2*3" or "2^3"
        let val = p.userInputs.val || '';
        // Handle exponents: 2^3 -> 2,2,2
        val = val.replace(/(\d+)\^(\d+)/g, (_, base, exp) => {
          const e = parseInt(exp);
          return isNaN(e) ? base : Array(e).fill(base).join(',');
        });
        const userVal = val.replace(/[\s\*x\^]/g, ',').split(',').filter(Boolean).map(Number).sort((a, b) => a - b).join(',');
        isCorrect = userVal === p.expectedValues.val;
      } else if (p.type === 'factorization' || p.type === 'quadratic') {
        // Normalize user input: e.g. "(x+2)(x+3)" -> extract 2, 3
        // Or for quadratic: "2, 3"
        const matches = p.userInputs.val?.match(/-?\d+/g);
        if (matches) {
          const userVals = matches.map(Number).sort((a, b) => a - b).join(',');
          isCorrect = userVals === p.expectedValues.val;
        }
      } else if (p.type === 'algebra') {
        isCorrect = Number(p.userInputs.x) === p.expectedValues.x;
      } else if (p.type === 'simultaneous') {
        isCorrect = Number(p.userInputs.x) === p.expectedValues.x &&
                    Number(p.userInputs.y) === p.expectedValues.y;
      }
      return { ...p, userCorrect: isCorrect };
    });

    setProblems(checkedProblems);
    setIsFinished(true);

    const correctCount = checkedProblems.filter(p => p.userCorrect).length;
    const problemsCount = LEVEL_PROBLEMS_COUNT[stats.level - 1];
    const timeLimit = LEVEL_TIME_LIMIT[stats.level - 1];
    const accuracy = Math.round((correctCount / problemsCount) * 100);

    let nextLevel = stats.level;
    let nextSubLevel = stats.subLevel;
    let levelChange: 'up' | 'down' | 'stay' = 'stay';

    if (accuracy >= ACCURACY_UP_THRESHOLD && elapsed <= timeLimit) {
      levelChange = 'up';
      nextSubLevel++;
      if (nextSubLevel > SUB_LEVEL_MAX) {
        if (nextLevel < 5) {
          nextLevel++;
          nextSubLevel = 1;
        } else {
          nextSubLevel = SUB_LEVEL_MAX;
        }
      }
    } else if (accuracy < ACCURACY_DOWN_THRESHOLD) {
      levelChange = 'down';
      nextSubLevel--;
      if (nextSubLevel < 1) {
        if (nextLevel > 1) {
          nextLevel--;
          nextSubLevel = SUB_LEVEL_MAX;
        } else {
          nextSubLevel = 1;
        }
      }
    }

    const newStats: UserStats = {
      ...stats,
      level: nextLevel,
      subLevel: nextSubLevel,
      totalCompleted: stats.totalCompleted + 1,
      lastAccuracy: accuracy,
      bestTime: (!stats.bestTime || elapsed < stats.bestTime) && accuracy === 100 ? elapsed : stats.bestTime,
      history: [
        ...stats.history,
        {
          date: new Date().toISOString(),
          level: stats.level,
          subLevel: stats.subLevel,
          accuracy,
          time: elapsed,
          problemTypes: Array.from(new Set(problems.map(p => p.type))),
          typeResults: (() => {
            const typeResults: { [type: string]: { correct: number; total: number } } = {};
            checkedProblems.forEach(p => {
              if (!typeResults[p.type]) {
                typeResults[p.type] = { correct: 0, total: 0 };
              }
              typeResults[p.type].total++;
              if (p.userCorrect) {
                typeResults[p.type].correct++;
              }
            });
            return typeResults;
          })()
        }
      ].slice(-100)
    };
    setStats(newStats);
    setLastLevelChange(levelChange);
    localStorage.setItem('math_drill_stats_v2', JSON.stringify(newStats));
  };

  const handleKeyDown = (e: React.KeyboardEvent, index: number) => {
    if (e.key === 'Enter') {
      const nextInput = document.querySelector(`input[data-index="${index + 1}"]`) as HTMLInputElement;
      if (nextInput) {
        nextInput.focus();
      } else if (!isFinished) {
        checkAnswers();
      }
    }
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const correctCount = problems.filter(p => p.userCorrect).length;
  const accuracy = isFinished ? Math.round((correctCount / problems.length) * 100) : 0;

  return (
    <div className="min-h-screen bg-[#F5F5F4] text-zinc-900 font-sans selection:bg-zinc-900 selection:text-white">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-zinc-200 px-6 py-4">
        <div className="max-w-5xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-zinc-900 rounded-lg flex items-center justify-center text-white shadow-lg shadow-zinc-900/20">
                <BrainCircuit size={24} />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight">難関校対策 数学計算ドリル</h1>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-widest">Level {stats.level}-{stats.subLevel}: {LEVEL_NAMES[stats.level - 1]}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <>
              <div className="hidden sm:flex items-center gap-4 text-sm font-bold text-zinc-500">
                <div className="flex items-center gap-1.5">
                  <Timer size={16} />
                  <span>{formatTime(elapsed)}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Target size={16} />
                  <span>{problems.filter(p => (p.userInputs.val || p.userInputs.x || p.userInputs.y)).length}/{LEVEL_PROBLEMS_COUNT[stats.level - 1]}</span>
                </div>
              </div>

              {!isFinished && (
                <button
                  onClick={checkAnswers}
                  className="hidden md:flex items-center gap-2 bg-emerald-600 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-emerald-700 transition-all shadow-lg shadow-emerald-600/20"
                >
                  <CheckCircle2 size={16} />
                  <span>答え合わせ</span>
                </button>
              )}

              <button
                onClick={generateDrill}
                disabled={isGenerating}
                className="flex items-center gap-2 bg-zinc-900 text-white px-4 py-2 rounded-lg text-sm font-bold hover:bg-zinc-800 transition-all disabled:opacity-50"
              >
                <RefreshCw size={16} className={isGenerating ? 'animate-spin' : ''} />
                <span className="hidden sm:inline">リセット</span>
              </button>
            </>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-12">
        <>
          {/* Stats Banner */}
          <section className="mb-12 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white p-4 rounded-xl border border-zinc-200 flex items-center gap-4 shadow-sm">
              <div className="w-10 h-10 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center">
                <Trophy size={20} />
              </div>
              <div>
                <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Best Time (100%)</p>
                <p className="text-lg font-bold">{stats.bestTime ? formatTime(stats.bestTime) : '--:--'}</p>
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-zinc-200 flex items-center gap-4 shadow-sm">
              <div className="w-10 h-10 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                <History size={20} />
              </div>
              <div>
                <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Total Completed</p>
                <p className="text-lg font-bold">{stats.totalCompleted} sets</p>
              </div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-zinc-200 flex items-center gap-4 shadow-sm">
              <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <ArrowUpCircle size={20} />
              </div>
              <div>
                <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Last Accuracy</p>
                <p className="text-lg font-bold">{stats.lastAccuracy}%</p>
              </div>
            </div>
          </section>

          {/* Level Result Banner */}
          <AnimatePresence>
            {isFinished && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-12 p-6 bg-zinc-900 text-white rounded-2xl shadow-xl flex flex-col sm:flex-row items-center justify-between gap-6"
              >
                <div className="flex items-center gap-6">
                  <div className={`w-16 h-16 rounded-2xl flex items-center justify-center ${
                    lastLevelChange === 'up' ? 'bg-emerald-500' :
                    lastLevelChange === 'down' ? 'bg-rose-500' : 'bg-zinc-700'
                  }`}>
                    {lastLevelChange === 'up' ? <ArrowUpCircle size={32} /> :
                     lastLevelChange === 'down' ? <ChevronDown size={32} /> : <Target size={32} />}
                  </div>
                  <div>
                    <h3 className="text-xl font-bold mb-1">
                      {lastLevelChange === 'up' ? 'レベルアップ！' :
                       lastLevelChange === 'down' ? 'レベルダウン...' : 'トレーニング完了'}
                    </h3>
                    <p className="text-zinc-400 text-sm">
                      現在のレベル: <span className="text-white font-bold">{stats.level}-{stats.subLevel}</span> |
                      正答率: <span className="text-white font-bold">{accuracy}%</span>
                    </p>
                  </div>
                </div>
                <div className="flex gap-3">
                  <button
                    onClick={generateDrill}
                    className="flex items-center gap-2 bg-white text-zinc-900 px-6 py-3 rounded-xl font-bold hover:bg-zinc-100 transition-all shadow-lg"
                  >
                    <RefreshCw size={20} />
                    <span>次のドリルへ</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Instructions */}
          {!isFinished && (
            <div className="mb-8 p-4 bg-white border-2 border-zinc-200 rounded-2xl flex items-center gap-4 text-zinc-600 shadow-sm">
              <div className="w-10 h-10 rounded-full bg-zinc-100 flex items-center justify-center text-zinc-900 shrink-0">
                <Keyboard size={20} />
              </div>
              <div className="text-sm">
                <p className="font-bold text-zinc-900 mb-0.5">解答の入力方法</p>
                <p>各問題の下にある入力欄に答えを入力してください。<kbd className="px-1.5 py-0.5 bg-zinc-100 border border-zinc-300 rounded text-[10px] font-bold mx-1">Enter</kbd>キーで次の問題へ進めます。最後に画面下部、または右上の「答え合わせ」ボタンを押してください。</p>
              </div>
            </div>
          )}

          {/* Problems Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-12">
            {problems.map((p, idx) => (
              <ProblemCard
                key={p.id}
                problem={p}
                index={idx}
                onInputChange={handleInputChange}
                onKeyDown={handleKeyDown}
                isFinished={isFinished}
              />
            ))}
          </div>

          {/* Bottom Action */}
          {!isFinished && (
            <div className="flex justify-center">
              <button
                onClick={checkAnswers}
                className="flex items-center gap-3 bg-zinc-900 text-white px-12 py-4 rounded-2xl font-bold text-lg hover:bg-zinc-800 transition-all shadow-xl"
              >
                <span>答え合わせをする</span>
                <CheckCircle2 size={24} />
              </button>
            </div>
          )}
        </>

        <AnalyticsSection stats={stats} formatTime={formatTime} />

        {/* Calculation Strategy Guide */}
        <section className="mt-12 p-8 bg-white border-2 border-zinc-200 rounded-3xl shadow-sm">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-2xl bg-zinc-900 text-white flex items-center justify-center">
              <BrainCircuit size={24} />
            </div>
            <div>
              <h2 className="text-xl font-bold tracking-tight">計算を劇的に速くする！攻略ガイド</h2>
              <p className="text-zinc-400 text-sm">難関校合格者が実践している「ミスを減らし、速度を上げる」コツ</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-4">
              <h3 className="font-bold text-zinc-900 flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-zinc-100 text-zinc-900 text-xs flex items-center justify-center">1</div>
                分数の「払い方」と「通分」の使い分け
              </h3>
              <ul className="space-y-3 text-sm text-zinc-600">
                <li className="flex gap-3">
                  <span className="text-zinc-900 font-bold">●</span>
                  <span><strong>方程式の場合：</strong> 両辺に分母の最小公倍数をかけて、真っ先に分数を消しましょう（分数を払う）。$x$ を求めるのが目的なので、分母はない方が楽です。</span>
                </li>
                <li className="flex gap-3">
                  <span className="text-zinc-900 font-bold">●</span>
                  <span><strong>文字式の計算の場合：</strong> 方程式ではないので勝手に分母を消せません。分母を一つにまとめて通分し、分子の計算に集中しましょう。</span>
                </li>
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-zinc-900 flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-zinc-100 text-zinc-900 text-xs flex items-center justify-center">2</div>
                ミスを激減させる「途中式」の書き方
              </h3>
              <ul className="space-y-3 text-sm text-zinc-600">
                <li className="flex gap-3">
                  <span className="text-zinc-900 font-bold">●</span>
                  <span><strong>カッコを省略しない：</strong> $-(2x-3)$ のような引き算では、必ずカッコを書いてから符号を反転させましょう。暗算はミスの元です。</span>
                </li>
                <li className="flex gap-3">
                  <span className="text-zinc-900 font-bold">●</span>
                  <span><strong>イコールの位置を揃える：</strong> 縦に計算を進める際、イコールの位置を揃えて書くと、式の変化が追いやすくなります。</span>
                </li>
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-zinc-900 flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-zinc-100 text-zinc-900 text-xs flex items-center justify-center">3</div>
                暗算を加速させる「速算テクニック」
              </h3>
              <ul className="space-y-3 text-sm text-zinc-600">
                <li className="flex gap-3">
                  <span className="text-zinc-900 font-bold">●</span>
                  <span><strong>25倍の計算：</strong> 100倍して4で割る（例：$16 \times 25 \rightarrow 1600 \div 4 = 400$）</span>
                </li>
                <li className="flex gap-3">
                  <span className="text-zinc-900 font-bold">●</span>
                  <span><strong>5で割る計算：</strong> 2倍して10で割る（例：$135 \div 5 \rightarrow 270 \div 10 = 27$）</span>
                </li>
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-zinc-900 flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-zinc-100 text-zinc-900 text-xs flex items-center justify-center">4</div>
                難関校レベルで差がつく「工夫」
              </h3>
              <ul className="space-y-3 text-sm text-zinc-600">
                <li className="flex gap-3">
                  <span className="text-zinc-900 font-bold">●</span>
                  <span><strong>分配法則の逆利用：</strong> $17 \times 13 + 17 \times 7 = 17 \times (13+7) = 340$ のように、共通の数字をくくり出せないか常に探しましょう。</span>
                </li>
                <li className="flex gap-3">
                  <span className="text-zinc-900 font-bold">●</span>
                  <span><strong>小数を分数に：</strong> $0.125 = 1/8$, $0.75 = 3/4$ など、よく出る小数は分数に直して計算すると約分が効いて速くなります。</span>
                </li>
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="font-bold text-zinc-900 flex items-center gap-2">
                <div className="w-6 h-6 rounded-full bg-zinc-100 text-zinc-900 text-xs flex items-center justify-center">5</div>
                因数分解・二次方程式の「見極め」
              </h3>
              <ul className="space-y-3 text-sm text-zinc-600">
                <li className="flex gap-3">
                  <span className="text-zinc-900 font-bold">●</span>
                  <span><strong>積から考える：</strong> $x^2+5x+6$ なら、まず積が6になるペア（1,6や2,3）を書き出し、その中から和が5になるものを選びます。</span>
                </li>
                <li className="flex gap-3">
                  <span className="text-zinc-900 font-bold">●</span>
                  <span><strong>符号のルール：</strong> 積がプラスなら2数は同符号、積がマイナスなら異符号です。これだけで候補が半分に絞れます。</span>
                </li>
              </ul>
            </div>
          </div>
        </section>

        {/* Footer Info */}
        <footer className="mt-20 pt-12 border-t border-zinc-200 text-center">
          <div className="inline-flex items-center gap-2 text-zinc-400 text-xs font-bold uppercase tracking-widest mb-4">
            <Keyboard size={14} />
            <span>分数回答例: 5/3 | 文字式回答例: 2x+3y/6</span>
          </div>
          <p className="text-zinc-400 text-[10px] max-w-md mx-auto">
            レベルアップ条件: 正答率{ACCURACY_UP_THRESHOLD}%以上、かつ{Math.floor(LEVEL_TIME_LIMIT[stats.level - 1]/60)}分以内での完了。
            日々の積み重ねが、難関校合格への最短ルートです。
          </p>
        </footer>
      </main>

      {/* Print styles */}
      <style dangerouslySetInnerHTML={{ __html: `
        @media print {
          header, button, section, .mb-12:not(.grid), footer { display: none !important; }
          main { padding: 0 !important; margin: 0 !important; max-width: 100% !important; }
          .grid { display: block !important; }
          .bg-white { border: 1px solid #eee !important; margin-bottom: 2rem !important; page-break-inside: avoid !important; }
          body { background: white !important; }
        }
      `}} />
    </div>
  );
}
