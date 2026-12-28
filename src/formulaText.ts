/**
 * Een formule in gewone tekens, voor een regel tekst waar geen getekende formule past: de vragen
 * die er bij een examen al staan ("Wat vroegen ze?"). `$\int_0^1 x^2\,dx$` wordt "∫₀¹ x² dx". Wat
 * geen eigen teken heeft, staat er zoals je het zou typen (`a/b`, `x^(n+k)`); de getekende formule
 * staat op Burgieclan.
 */

const pairs = (text: string): Record<string, string> =>
  Object.fromEntries(
    text
      .trim()
      .split(/\s+/)
      .map((pair) => pair.split('=') as [string, string]),
  );

const SYMBOLS: Record<string, string> = {
  ...pairs(`
    alpha=α beta=β gamma=γ delta=δ epsilon=ε varepsilon=ε zeta=ζ eta=η theta=θ vartheta=ϑ iota=ι kappa=κ lambda=λ mu=μ nu=ν
    xi=ξ pi=π rho=ρ sigma=σ tau=τ upsilon=υ phi=φ varphi=φ chi=χ psi=ψ omega=ω Gamma=Γ Delta=Δ Theta=Θ Lambda=Λ Xi=Ξ Pi=Π
    Sigma=Σ Upsilon=Υ Phi=Φ Psi=Ψ Omega=Ω int=∫ iint=∬ iiint=∭ oint=∮ sum=∑ prod=∏ partial=∂ nabla=∇ infty=∞ cdot=· times=×
    div=÷ pm=± mp=∓ leq=≤ le=≤ geq=≥ ge=≥ neq=≠ ne=≠ approx=≈ sim=∼ simeq=≃ equiv=≡ cong=≅ propto=∝ ll=≪ gg=≫ to=→
    rightarrow=→ longrightarrow=→ leftarrow=← leftrightarrow=↔ Rightarrow=⇒ implies=⇒ Leftarrow=⇐ Leftrightarrow=⇔ iff=⇔
    mapsto=↦ uparrow=↑ downarrow=↓ forall=∀ exists=∃ in=∈ notin=∉ subset=⊂ subseteq=⊆ supset=⊃ cup=∪ cap=∩ emptyset=∅
    varnothing=∅ setminus=∖ land=∧ wedge=∧ lor=∨ vee=∨ neg=¬ oplus=⊕ otimes=⊗ circ=∘ bullet=• star=⋆ ast=∗ angle=∠ perp=⊥
    parallel=∥ mid=| ldots=… cdots=⋯ dots=… vdots=⋮ hbar=ℏ ell=ℓ Re=ℜ Im=ℑ degree=° prime=′ langle=⟨ rangle=⟩ lfloor=⌊
    rfloor=⌋ lceil=⌈ rceil=⌉ lVert=‖ rVert=‖ Vert=‖ vert=| lvert=| rvert=|`),
  quad: '  ', qquad: '  ', ' ': ' ', ',': ' ', ';': ' ', ':': ' ', '!': '', '|': '‖',
  '{': '{', '}': '}', '%': '%', $: '$', '&': '&', '#': '#', _: '_', '\\': '; ',
};
/** Doet iets met de grootte of het uitzicht, en zegt in een regel tekst niets. */
const SILENT = new Set(['left', 'right', 'big', 'Big', 'bigg', 'Bigg', 'bigl', 'bigr', 'displaystyle', 'textstyle', 'limits', 'nolimits', 'nonumber', 'hline']);
/** Hoort tegen wat erachter staat. */
const PREFIX = new Set(['partial', 'nabla', 'neg']);
/** Een streepje, hoedje of pijl op een teken. */
const MARKS: Record<string, string> = { vec: '\u20d7', overrightarrow: '\u20d7', hat: '\u0302', widehat: '\u0302', bar: '\u0304', overline: '\u0304', tilde: '\u0303', dot: '\u0307', ddot: '\u0308' };
const FENCES: Record<string, [string, string]> = { pmatrix: ['(', ')'], bmatrix: ['[', ']'], vmatrix: ['|', '|'], cases: ['{ ', ''] };

const table = (from: string, to: string): Record<string, string> => {
  const target = [...to];
  return Object.fromEntries([...from].map((sign, index) => [sign, target[index]]));
};
const UP = table('0123456789+-=()abcdefghijklmnoprstuvwxyzT*′', '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ᵃᵇᶜᵈᵉᶠᵍʰⁱʲᵏˡᵐⁿᵒᵖʳˢᵗᵘᵛʷˣʸᶻᵀ*′');
const DOWN = table('0123456789+-=()aehijklmnoprstuvx', '₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎ₐₑₕᵢⱼₖₗₘₙₒₚᵣₛₜᵤᵥₓ');

/** Zet haakjes rond wat uit meer dan een term bestaat. */
const wrapped = (text: string) => (/[\s+\-·/=]/.test(text) && !/^\([^()]*\)$/.test(text) ? `(${text})` : text);

function shifted(text: string, signs: Record<string, string>, fallback: string): string {
  const tight = text.replace(/\s+/g, '');
  if (tight === '') return '';
  if ([...tight].every((sign) => signs[sign] !== undefined)) return [...tight].map((sign) => signs[sign]).join('');
  return `${fallback}${[...tight].length > 1 ? `(${text.trim()})` : tight}`;
}

function convert(latex: string): string {
  let at = 0;

  /** Wat na `^`, `\frac`, ... komt: een groep tussen accolades, een commando of een teken. */
  const argument = (): string => {
    while (latex[at] === ' ') at += 1;
    if (at >= latex.length) return '';
    if (latex[at] === '{') {
      at += 1;
      return until('}');
    }
    if (latex[at] === '\\') return command();
    const sign = String.fromCodePoint(latex.codePointAt(at)!);
    at += sign.length;
    return sign;
  };

  const command = (): string => {
    at += 1;
    const name = /^(?:[a-zA-Z]+|[\s\S])/.exec(latex.slice(at))?.[0] ?? '';
    at += name.length;
    if (SILENT.has(name) || PREFIX.has(name)) while (latex[at] === ' ') at += 1;
    if (/^[dt]?frac$/.test(name)) return `${wrapped(argument())}/${wrapped(argument())}`;
    if (name === 'binom') return `(${argument()} ${argument()})`;
    if (name === 'sqrt') {
      let root = '';
      if (latex[at] === '[') {
        at += 1;
        root = shifted(until(']'), UP, '');
      }
      const body = argument();
      return `${root}√${[...body].length > 1 ? `(${body})` : body}`;
    }
    if (name === 'begin' || name === 'end') {
      const fence = FENCES[argument()] ?? ['', ''];
      // De kolommen van een `array`.
      if (name === 'begin' && latex[at] === '{') argument();
      return fence[name === 'begin' ? 0 : 1];
    }
    if (MARKS[name]) {
      const body = argument();
      return [...body].length === 1 ? body + MARKS[name] : body;
    }
    if (SILENT.has(name)) {
      if (latex[at] === '.') at += 1;
      return '';
    }
    if (SYMBOLS[name] !== undefined) return SYMBOLS[name];
    // `\text{...}`, `\mathbf{...}`: enkel wat erin staat. Een onbekend commando: zijn naam, zoals `\sin`.
    if (/^(?:text|math|operatorname|boldsymbol|bm|underline)/.test(name)) return argument();
    return latex[at] === undefined || /[\s^_({[)]/.test(latex[at]) ? name : `${name} `;
  };

  const until = (end: string | null): string => {
    let out = '';
    while (at < latex.length) {
      const sign = latex[at];
      if (sign === end) {
        at += 1;
        break;
      }
      if (sign === '\\') {
        const piece = command();
        // `x\sin x`: een woord plakt niet aan wat ervoor staat.
        out += /^[a-z]{2}/i.test(piece) && /[a-z0-9)]$/i.test(out) ? ` ${piece}` : piece;
      } else if (sign === '{') out += argument();
      else if (sign === '^' || sign === '_') {
        at += 1;
        out += sign === '^' ? shifted(argument(), UP, '^') : shifted(argument(), DOWN, '_');
      } else {
        out += sign === '&' || sign === '~' ? ' ' : sign === '}' ? '' : sign;
        at += 1;
      }
    }
    return out;
  };

  return until(null).replace(/\s+/g, ' ').replace(/ ;/g, ';').trim();
}

/** Dezelfde regels als op Burgieclan (`findPastedMath`): `van $50 naar $100` zijn twee prijzen. */
const FORMULA = /(?<![\\$])(?:\$\$([\s\S]+?)\$\$|\$([^\s$](?:[^$\n]*?[^\s$\\])?)\$|\$[^\S\n]+([^$\n]+?)[^\S\n]+\$)(?!\$)/g;

export function formulaText(text: string): string {
  return text
    .replace(FORMULA, (whole, display?: string, inline?: string, spaced?: string) => convert(display ?? inline ?? spaced ?? '') || whole)
    .replace(/ {2,}/g, ' ')
    .replace(/ ([.,;:?!])(?=\s|$)/g, '$1')
    .trim();
}
