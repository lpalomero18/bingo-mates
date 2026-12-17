import json, sys
from sympy import symbols, sympify, diff, simplify, Rational, E, log, sqrt, exp, S
x = symbols('x')
loc = {'x': x, 'ln': log, 'e': E}
def P(s): return sympify(s.replace('^','**'), locals=loc)

B, C, Q, V = "Reglas básicas", "Regla de la cadena", "Producto y cociente", "Derivada en un punto"
# (subtema, nivel, f_latex, f_sympy, sol_latex, sol_sympy)
D = [
 (B,1,r"x^5","x^5",r"5x^4","5*x^4"),
 (B,1,r"3x^4-2x^2+7","3*x^4-2*x^2+7",r"12x^3-4x","12*x^3-4*x"),
 (B,1,r"5x^3-x^2+4x","5*x^3-x^2+4*x",r"15x^2-2x+4","15*x^2-2*x+4"),
 (B,1,r"\sqrt{x}","sqrt(x)",r"\dfrac{1}{2\sqrt{x}}","1/(2*sqrt(x))"),
 (B,1,r"\dfrac{1}{x}","1/x",r"-\dfrac{1}{x^2}","-1/x^2"),
 (B,1,r"\dfrac{4}{x^2}","4/x^2",r"-\dfrac{8}{x^3}","-8/x^3"),
 (B,1,r"e^x+x^2","e^x+x^2",r"e^x+2x","e^x+2*x"),
 (B,1,r"\ln x+3x","ln(x)+3*x",r"\dfrac{1}{x}+3","1/x+3"),
 (B,1,r"2e^x-\ln x","2*e^x-ln(x)",r"2e^x-\dfrac{1}{x}","2*e^x-1/x"),
 (B,1,r"\dfrac{x^3}{3}-\dfrac{x^2}{2}","x^3/3-x^2/2",r"x^2-x","x^2-x"),
 (B,1,r"6\sqrt[3]{x}","6*x^(1/3)",r"\dfrac{2}{\sqrt[3]{x^2}}","2/x^(2/3)"),
 (B,1,r"7x-\dfrac{5}{x}","7*x-5/x",r"7+\dfrac{5}{x^2}","7+5/x^2"),
 (B,1,r"3\sqrt{x}+x^4","3*sqrt(x)+x^4",r"\dfrac{3}{2\sqrt{x}}+4x^3","3/(2*sqrt(x))+4*x^3"),
 (B,1,r"x^7-7x","x^7-7*x",r"7x^6-7","7*x^6-7"),
 (C,2,r"(3x+1)^5","(3*x+1)^5",r"15(3x+1)^4","15*(3*x+1)^4"),
 (C,2,r"(x^2-4)^3","(x^2-4)^3",r"6x(x^2-4)^2","6*x*(x^2-4)^2"),
 (C,2,r"\sqrt{2x+1}","sqrt(2*x+1)",r"\dfrac{1}{\sqrt{2x+1}}","1/sqrt(2*x+1)"),
 (C,2,r"e^{3x}","e^(3*x)",r"3e^{3x}","3*e^(3*x)"),
 (C,2,r"e^{x^2}","e^(x^2)",r"2x\,e^{x^2}","2*x*e^(x^2)"),
 (C,2,r"\ln(x^2+1)","ln(x^2+1)",r"\dfrac{2x}{x^2+1}","2*x/(x^2+1)"),
 (C,2,r"\ln(3x-2)","ln(3*x-2)",r"\dfrac{3}{3x-2}","3/(3*x-2)"),
 (C,2,r"\sqrt{x^2+1}","sqrt(x^2+1)",r"\dfrac{x}{\sqrt{x^2+1}}","x/sqrt(x^2+1)"),
 (C,2,r"(1-2x)^4","(1-2*x)^4",r"-8(1-2x)^3","-8*(1-2*x)^3"),
 (C,2,r"e^{-x^2}","e^(-x^2)",r"-2x\,e^{-x^2}","-2*x*e^(-x^2)"),
 (C,2,r"\dfrac{1}{x^2+1}","1/(x^2+1)",r"-\dfrac{2x}{(x^2+1)^2}","-2*x/(x^2+1)^2"),
 (C,2,r"e^{2x+1}","e^(2*x+1)",r"2e^{2x+1}","2*e^(2*x+1)"),
 (C,2,r"\sqrt{x^3-x}","sqrt(x^3-x)",r"\dfrac{3x^2-1}{2\sqrt{x^3-x}}","(3*x^2-1)/(2*sqrt(x^3-x))"),
 (C,2,r"\ln(x^2-3x)","ln(x^2-3*x)",r"\dfrac{2x-3}{x^2-3x}","(2*x-3)/(x^2-3*x)"),
 (C,2,r"(x^3+2x)^2","(x^3+2*x)^2",r"2(x^3+2x)(3x^2+2)","2*(x^3+2*x)*(3*x^2+2)"),
 (Q,3,r"x\,e^x","x*e^x",r"(x+1)e^x","(x+1)*e^x"),
 (Q,3,r"x^2\ln x","x^2*ln(x)",r"2x\ln x+x","2*x*ln(x)+x"),
 (Q,3,r"(x^2+1)e^x","(x^2+1)*e^x",r"(x+1)^2e^x","(x+1)^2*e^x"),
 (Q,3,r"(2x-1)(x^2+3)","(2*x-1)*(x^2+3)",r"6x^2-2x+6","6*x^2-2*x+6"),
 (Q,3,r"\dfrac{x^2}{x+1}","x^2/(x+1)",r"\dfrac{x^2+2x}{(x+1)^2}","(x^2+2*x)/(x+1)^2"),
 (Q,3,r"\dfrac{x+1}{x-1}","(x+1)/(x-1)",r"-\dfrac{2}{(x-1)^2}","-2/(x-1)^2"),
 (Q,3,r"\dfrac{e^x}{x}","e^x/x",r"\dfrac{(x-1)e^x}{x^2}","(x-1)*e^x/x^2"),
 (Q,3,r"\dfrac{\ln x}{x}","ln(x)/x",r"\dfrac{1-\ln x}{x^2}","(1-ln(x))/x^2"),
 (Q,3,r"\dfrac{x}{x^2+1}","x/(x^2+1)",r"\dfrac{1-x^2}{(x^2+1)^2}","(1-x^2)/(x^2+1)^2"),
 (Q,3,r"\dfrac{2x+3}{x^2}","(2*x+3)/x^2",r"-\dfrac{2x+6}{x^3}","-(2*x+6)/x^3"),
 (Q,3,r"x^2e^{-x}","x^2*e^(-x)",r"(2x-x^2)e^{-x}","(2*x-x^2)*e^(-x)"),
 (Q,3,r"\dfrac{x-2}{x+3}","(x-2)/(x+3)",r"\dfrac{5}{(x+3)^2}","5/(x+3)^2"),
 (Q,3,r"x\ln x","x*ln(x)",r"\ln x+1","ln(x)+1"),
 (Q,3,r"x^3e^{2x}","x^3*e^(2*x)",r"x^2(2x+3)e^{2x}","x^2*(2*x+3)*e^(2*x)"),
 (Q,3,r"e^x(x^2-3)","e^x*(x^2-3)",r"e^x(x^2+2x-3)","e^x*(x^2+2*x-3)"),
 (Q,3,r"x\sqrt{x+1}","x*sqrt(x+1)",r"\dfrac{3x+2}{2\sqrt{x+1}}","(3*x+2)/(2*sqrt(x+1))"),
 (Q,3,r"\dfrac{3x}{x^2-1}","3*x/(x^2-1)",r"-\dfrac{3(x^2+1)}{(x^2-1)^2}","-3*(x^2+1)/(x^2-1)^2"),
 (Q,3,r"\dfrac{\ln x}{x^2}","ln(x)/x^2",r"\dfrac{1-2\ln x}{x^3}","(1-2*ln(x))/x^3"),
]
# derivada en un punto: (nivel, f_latex, f_sympy, a, sol_latex)
V_ = [
 (1,r"x^3-2x","x^3-2*x",2,r"10"),
 (2,r"e^{2x}","e^(2*x)",0,r"2"),
 (2,r"\ln(x^2+1)","ln(x^2+1)",1,r"1"),
 (3,r"\dfrac{x-1}{x+1}","(x-1)/(x+1)",1,r"\dfrac{1}{2}"),
 (3,r"x^2e^x","x^2*e^x",1,r"3e"),
 (2,r"\sqrt{4x+1}","sqrt(4*x+1)",2,r"\dfrac{2}{3}"),
 (1,r"2x^4-3x","2*x^4-3*x",1,r"5"),
 (3,r"x\ln x","x*ln(x)",E**3,r"4"),
]
probs=[]; seen=set(); ok=True
def add(sub,niv,enun,sol_tex,sol_val):
    global ok
    key=simplify(sol_val)
    for k,_ in seen:
        if simplify(k-key)==0: print("SOLUCION REPETIDA:",enun,sol_tex); ok=False
    seen.add((key,sol_tex))
    probs.append({"id":len(probs)+1,"tema":"Derivadas","subtema":sub,"nivel":niv,
                  "enunciado":enun,"solucion":"$"+sol_tex+"$"})
for sub,niv,fl,fs,sl,ss in D:
    if simplify(diff(P(fs),x)-P(ss))!=0: print("ERROR derivada:",fl); ok=False
    add(sub,niv,"Deriva $f(x)="+fl+"$.",sl,P(ss))
for niv,fl,fs,a,sl in V_:
    a_s = "e^3" if a==E**3 else str(a)
    val=diff(P(fs),x).subs(x,a)
    exp_=simplify(val)
    chk=P(sl.replace(r"\dfrac{1}{2}","1/2").replace(r"\dfrac{2}{3}","2/3").replace("3e","3*e"))
    if simplify(exp_-chk)!=0: print("ERROR punto:",fl,exp_,sl); ok=False
    add(V,niv,"Si $f(x)="+fl+"$, calcula $f'("+a_s+")$.",sl,exp_)
print(len(probs),"problemas; OK" if ok else "CON ERRORES")
if not ok: sys.exit(1)
json.dump({"nombre":"Derivadas — CCSS II","descripcion":"Reglas básicas, regla de la cadena, producto y cociente, y derivada en un punto. Niveles 1 (básico) a 3 (producto/cociente).","problemas":probs},
          open("banks/derivadas.json","w"),ensure_ascii=False,indent=1)
