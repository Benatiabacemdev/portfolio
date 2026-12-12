/** @jest-environment node */
import { buildPolicy, findUnhashable, hashScript, inlineScripts, nginxDirective } from "./csp";

describe("inlineScripts", () => {
  it("garde le contenu exact des scripts en ligne et ignore ceux qui ont un src", () => {
    const html =
      '<head><script src="/_next/a.js" async=""></script>' +
      "<script>self.__next_f.push([0])</script></head>" +
      '<body><SCRIPT id="x">\n  a();\n</SCRIPT ><script>b()</script></body>';
    expect(inlineScripts(html)).toEqual(["self.__next_f.push([0])", "\n  a();\n", "b()"]);
  });

  it("renvoie une liste vide sans script en ligne", () => {
    expect(inlineScripts('<p>texte</p><script src="/a.js"></script>')).toEqual([]);
  });
});

describe("hashScript", () => {
  it("calcule le sha256 en base64 au format CSP", () => {
    expect(hashScript("alert(1)")).toBe("'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI='");
  });

  it("hache les octets UTF-8 : un accent change l'empreinte", () => {
    expect(hashScript("é")).not.toBe(hashScript("e"));
  });
});

describe("findUnhashable", () => {
  it("signale les gestionnaires d'événements et les liens javascript:", () => {
    const html = '<button onclick="go()">x</button><a href="javascript:void(0)">y</a><img src=x onerror=z>';
    expect(findUnhashable(html)).toHaveLength(3);
  });

  it("ne signale ni le texte des scripts ni des attributs ordinaires", () => {
    const html =
      '<script>self.__next_f.push(["<a onclick=x>"])</script>' +
      '<a href="/chat/" data-online="1" class="button">Chat</a><p>javascript: le langage</p>';
    expect(findUnhashable(html)).toEqual([]);
  });
});

describe("buildPolicy", () => {
  it("autorise les scripts par empreinte, sans unsafe-inline, triés et sans doublon", () => {
    const policy = buildPolicy(["'sha256-B'", "'sha256-A'", "'sha256-B'"]);
    expect(policy).toContain("script-src 'self' 'sha256-A' 'sha256-B';");
    const scriptSrc = policy.split("; ").find((d) => d.startsWith("script-src"));
    expect(scriptSrc).not.toContain("unsafe-inline");
  });

  it("limite tout au même domaine et interdit l'affichage en iframe", () => {
    const policy = buildPolicy([]);
    for (const directive of ["default-src 'self'", "connect-src 'self'", "object-src 'none'", "frame-ancestors 'none'"]) {
      expect(policy).toContain(directive);
    }
  });
});

describe("nginxDirective", () => {
  it("produit un add_header envoyé même sur les erreurs", () => {
    expect(nginxDirective("default-src 'self'")).toContain(
      `add_header Content-Security-Policy "default-src 'self'" always;`,
    );
  });
});
