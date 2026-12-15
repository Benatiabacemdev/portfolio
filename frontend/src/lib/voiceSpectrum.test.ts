import { chatActivity, spectrum } from "./voiceSpectrum";

function log(busy: boolean, withStatus: boolean) {
  const el = document.createElement("div");
  el.setAttribute("role", "log");
  el.setAttribute("aria-busy", String(busy));
  if (withStatus) {
    const dots = document.createElement("div");
    dots.setAttribute("role", "status");
    el.appendChild(dots);
  }
  return el;
}

test("état du chat : au repos, réfléchit (points d'attente), parle (texte qui arrive)", () => {
  expect(chatActivity(null)).toBe("idle");
  expect(chatActivity(log(false, false))).toBe("idle");
  expect(chatActivity(log(true, true))).toBe("thinking");
  expect(chatActivity(log(true, false))).toBe("talking");
});

test("spectre : une valeur par barre, entre 0 et 1", () => {
  const values = spectrum(120, 3.7, 1);
  expect(values).toHaveLength(120);
  values.forEach((v) => {
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThanOrEqual(1);
  });
});

test("spectre : rien au repos, et plus ample quand l'IA parle que quand elle réfléchit", () => {
  expect(Math.max(...spectrum(60, 1.2, 0))).toBe(0);
  const sum = (level: number) => spectrum(60, 1.2, level).reduce((a, b) => a + b, 0);
  expect(sum(1)).toBeGreaterThan(sum(0.35));
});

test("spectre : l'onde se referme sur le cercle (pas de saut entre la dernière et la première barre)", () => {
  const values = spectrum(360, 2.5, 1);
  const neighbours = values.slice(1).map((v, i) => Math.abs(v - values[i]));
  const largestStep = Math.max(...neighbours);
  expect(Math.abs(values[0] - values[359])).toBeLessThanOrEqual(largestStep * 1.01);
});

test("spectre : l'onde change avec le temps", () => {
  expect(spectrum(60, 0, 1)).not.toEqual(spectrum(60, 0.5, 1));
});
