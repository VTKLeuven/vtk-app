// Kijkt `src/formulaText.ts` en de controle van een examenvraag na; draait mee met
// `npm run contract:check` (geen eigen npm-script, zie daar).
//
// Gebruik: node scripts/formules.mjs
const { formulaText } = await import('../src/formulaText.ts');
const { looksLikeExamQuestion } = await import('../src/api/contract.ts');

const CASES = [
  ['Bereken $\\int_0^\\pi x\\sin x\\,dx$ .', 'Bereken ∫₀^π x sin x dx.'],
  ['Los $y\'\'+4y=\\cos 2x$ op', "Los y''+4y=cos 2x op"],
  ['$E=mc^2$', 'E=mc²'],
  ['$\\frac{a+b}{2}$ en $\\dfrac12$', '(a+b)/2 en 1/2'],
  ['$\\sqrt{x^2+1}$, $\\sqrt[3]{x}$, $\\sqrt2$', '√(x²+1), ³√x, √2'],
  ['$\\sum_{i=1}^{n} \\alpha_i \\leq \\infty$', '∑ᵢ₌₁ⁿ αᵢ ≤ ∞'],
  ['$e^{-\\lambda t}$ en $x^{n+k}$', 'e^(-λ t) en xⁿ⁺ᵏ'],
  ['$\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}$', '( 1 2; 3 4 )'],
  ['$\\left( \\frac{\\partial u}{\\partial t} \\right)$', '( ∂u/∂t )'],
  ['$\\mathbf{F} = m \\vec{a}$ met $F_{\\text{max}}$', 'F = m a\u20d7 met Fₘₐₓ'],
  ['$x \\in \\mathbb{R}$, $\\lim_{x \\to 0} f(x)$', 'x ∈ R, lim_(x → 0) f(x)'],
  ['$$\n\\oint E \\cdot dA\n$$', '∮ E · dA'],
  // Geen formule: dan blijft alles zoals het was.
  ['van $50 naar $100', 'van $50 naar $100'],
  ['kost 5$ of \\$x$', 'kost 5$ of \\$x$'],
  ['<b>vet</b> & {zo}', '<b>vet</b> & {zo}'],
  // Kapot: iets leesbaars, en nooit een fout of een lus.
  ['$\\frac{a$', 'a/'],
  ['$x^$ $}{$ $\\$', 'x $}{$ $\\$'],
];
const problems = CASES.flatMap(([from, to]) => {
  const got = formulaText(from);
  return got === to ? [] : [`${JSON.stringify(from)}\n    gaf      ${JSON.stringify(got)}\n    verwacht ${JSON.stringify(to)}`];
});
for (const text of ['Taylorreeks', 'Wet v. Ohm', 'ODE 2', '$E=mc^2$']) if (!looksLikeExamQuestion(text)) problems.push(`"${text}" is een vraag`);
for (const text of ['ik weet niets meer', 'geen idee meer', 'asdf qwerty', 'blabla stuff', 'no idea']) if (looksLikeExamQuestion(text)) problems.push(`"${text}" is geen vraag`);

if (problems.length > 0) {
  console.error(`formules: ${problems.length} fout\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`formules: ${CASES.length} omzettingen kloppen`);
