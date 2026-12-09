import { formatMonthPeriod, formatPeriod } from "./period";

test("affiche les années de début et de fin", () => {
  expect(formatPeriod("2021-01", "2023-01", "aujourd'hui")).toBe("2021 – 2023");
});

test("une mission en cours affiche le libellé « aujourd'hui »", () => {
  expect(formatPeriod("2023-02", null, "aujourd'hui")).toBe("2023 – aujourd'hui");
});

test("une mission sur une seule année n'affiche qu'une année", () => {
  expect(formatPeriod("2017-06", "2017-11", "aujourd'hui")).toBe("2017");
});

describe("formatMonthPeriod", () => {
  test("affiche le mois et l'année de début et de fin", () => {
    expect(formatMonthPeriod("2021-01", "2023-01", "aujourd'hui", "fr")).toBe("janv. 2021 – janv. 2023");
  });

  test("une mission en cours se termine par le libellé « aujourd'hui »", () => {
    expect(formatMonthPeriod("2023-02", null, "aujourd'hui", "fr")).toBe("févr. 2023 – aujourd'hui");
  });
});
