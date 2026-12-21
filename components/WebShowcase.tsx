"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import {
  ArrowRight,
  BatteryFull,
  Check,
  ChevronLeft,
  ChevronRight,
  Lock,
  Signal,
  Wifi,
} from "lucide-react";
import Reveal from "./Reveal";
import { useLanguage } from "./LanguageContext";

gsap.registerPlugin(ScrollTrigger);

// Precios ocultos temporalmente mientras se definen. Cambiar a true para volver a mostrarlos.
const SHOW_PRICES = false;

type Ref = React.RefObject<HTMLDivElement>;

// Distancia desde la posición final de un elemento hasta el centro de su capa (sin contar transformaciones).
function offsetIn(el: HTMLElement, root: HTMLElement) {
  let x = 0, y = 0;
  let n: HTMLElement | null = el;
  while (n && n !== root) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent as HTMLElement | null; }
  return { x, y };
}
const toCenterX = (el: HTMLElement, root: HTMLElement) => () => root.offsetWidth / 2 - (offsetIn(el, root).x + el.offsetWidth / 2);
const toCenterY = (el: HTMLElement, root: HTMLElement) => () => root.offsetHeight / 2 - (offsetIn(el, root).y + el.offsetHeight / 2);

// Sección "Páginas web": los dispositivos avanzan con el scroll (hacia adelante y hacia atrás).
export default function WebShowcase() {
  const { t } = useLanguage();
  const w = t.webs;

  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const layer1Ref = useRef<HTMLDivElement>(null);
  const layer2Ref = useRef<HTMLDivElement>(null);
  const laptopRef = useRef<HTMLDivElement>(null);
  const laptopIntroRef = useRef<HTMLDivElement>(null);
  const laptopSizeRef = useRef<HTMLDivElement>(null);
  const laptopRigRef = useRef<HTMLDivElement>(null);
  const laptopLidRef = useRef<HTMLDivElement>(null);
  const laptopPanelRef = useRef<HTMLDivElement>(null);
  const laptopScreenRef = useRef<HTMLDivElement>(null);
  const laptopNavRef = useRef<HTMLDivElement>(null);
  const tabletRef = useRef<HTMLDivElement>(null);
  const tabletScreenRef = useRef<HTMLDivElement>(null);
  const tabletNavRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
  const phoneScreenRef = useRef<HTMLDivElement>(null);
  const phoneNavRef = useRef<HTMLDivElement>(null);
  const text1Ref = useRef<HTMLDivElement>(null);
  const text2Ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current, layer1 = layer1Ref.current, layer2 = layer2Ref.current;
    const laptopIntro = laptopIntroRef.current;
    const rig = laptopRigRef.current, lid = laptopLidRef.current, panel = laptopPanelRef.current;
    const laptopSize = laptopSizeRef.current;
    const laptop = laptopRef.current, tablet = tabletRef.current, phone = phoneRef.current;
    const text1 = text1Ref.current, text2 = text2Ref.current;
    const scene = rig?.parentElement;
    if (!stage || !laptopSize || !layer1 || !layer2 || !laptopIntro || !rig || !lid || !panel || !scene || !laptop || !tablet || !phone || !text1 || !text2) return;

    const laptopX = toCenterX(laptop, layer1), laptopY = toCenterY(laptop, layer1);
    const phoneX = toCenterX(phone, layer2), phoneY = toCenterY(phone, layer2);

    // Medidas de la laptop 3D: gira sobre el centro de su base; mientras está cerrada o de frente va centrada.
    const rigOrigin = () => `50% 100% ${rig.offsetHeight * 0.48}px`;
    const rigCenterX = () => scene.offsetWidth / 2 - (rig.offsetLeft + rig.offsetWidth / 2);
    const rigTopY = () => scene.offsetHeight / 2 - (rig.offsetTop + rig.offsetHeight);
    const rigFrontY = () => scene.offsetHeight / 2 - (rig.offsetTop + rig.offsetHeight * 0.62);
    // Al girar sobre el centro de la base se corre a la izquierda; esto la devuelve a su columna.
    const rigSideX = () => rig.offsetHeight * 0.48 * Math.sin((36 * Math.PI) / 180);
    // La laptop se dibuja a su tamaño grande (el del centro) y se reduce al ir a su columna:
    // reducir se ve nítido; agrandar con escala pixelaba la tapa y la pantalla. Debe coincidir con w-[130%] / lg:w-[150%].
    const centerScale = () => (window.innerWidth >= 1024 ? 1.5 : 1.3);
    // En computadora, junto al texto: un poco más grande, pegada al borde izquierdo del contenedor y más abajo
    const isDesktop = () => window.innerWidth >= 1024;
    const sideScale = () => (isDesktop() ? 1.1 : 1);
    const sideX = () => (isDesktop() ? -laptop.offsetWidth * 0.02 : -laptop.offsetWidth * 0.035); // en móvil: el cuerpo de la laptop centrado a la vista
    const sideY = () => (isDesktop() ? laptop.offsetWidth * 0.15 : 0);
    // Igual con el teléfono: se dibuja al tamaño del centro (1.3) y se reduce en su sitio.
    const PHONE_BIG = 1.3;

    // Antes de quedar fija: la laptop cerrada baja desde la franja de arriba mientras la sección sube,
    // sin pasar nunca del borde de abajo de la pantalla (siempre queda un espacio en blanco debajo).
    // (Mueve el envoltorio interior; la posición la lleva solo la línea de tiempo principal.)
    const introY = () => -(offsetIn(laptop, stage).y + laptopY() + (laptop.offsetHeight * (1 + centerScale())) / 2);
    const introEase = gsap.parseEase("power1.out");
    // En celular y tablet el scroll va por un hilo aparte y una corrección inmediata llegaba un cuadro tarde
    // (la tapa daba saltitos). Allí la laptop también sale de la franja, pero se mueve suavizada hacia su
    // posición y sin el tope del borde de abajo.
    const introSmooth = gsap.quickTo(laptopIntro, "y", { duration: 0.35, ease: "power2.out" });
    const placeIntro = (progress: number, immediate = false) => {
      if (!isDesktop()) {
        const y = progress >= 1 ? 0 : introY() * (1 - introEase(progress));
        if (immediate) { gsap.set(laptopIntro, { autoAlpha: 1, y }); introSmooth(y, y); }
        else { gsap.set(laptopIntro, { autoAlpha: 1 }); introSmooth(y); }
        return;
      }
      if (progress >= 1) { gsap.set(laptopIntro, { autoAlpha: 1, y: 0 }); return; }
      const current = Number(gsap.getProperty(laptopIntro, "y")) || 0;
      const bottom = lid.getBoundingClientRect().bottom - current; // borde de abajo de la tapa sin este desplazamiento
      const margin = Math.max(32, window.innerHeight * 0.07);
      const fromBand = introY() * (1 - introEase(progress));
      const aboveEdge = window.innerHeight - margin - bottom;
      gsap.set(laptopIntro, { autoAlpha: 1, y: Math.min(0, fromBand, aboveEdge) });
    };
    const intro = ScrollTrigger.create({
      trigger: trackRef.current,
      start: "top bottom",
      end: "top top",
      onUpdate: (self) => placeIntro(self.progress),
      onRefresh: (self) => placeIntro(self.progress, true),
    });

    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: {
        trigger: trackRef.current,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.6,
        invalidateOnRefresh: true,
      },
    });

    // 1. Cerrada vista desde arriba (logo en la tapa), se queda un momento y se acomoda de frente
    tl.fromTo(rig,
      { rotationX: -84, rotationY: 0, x: rigCenterX, y: rigTopY, transformOrigin: rigOrigin },
      { rotationX: -10, rotationY: 0, x: rigCenterX, y: rigFrontY, transformOrigin: rigOrigin, duration: 1.6, ease: "power1.inOut" }, 0.8);
    // 2. Se abre la pantalla
    tl.fromTo(lid, { rotationX: -89, transformOrigin: "50% 100%" }, { rotationX: -7, duration: 1.4, ease: "power2.inOut" }, 2.2);
    // 3. Va a su columna girando de lado (se achica) y aparece el texto
    tl.fromTo(laptop, { x: laptopX, y: laptopY }, { x: sideX, y: sideY, duration: 1.6, ease: "power1.inOut" }, 3.6);
    tl.fromTo(laptopSize, { scale: 1 }, { scale: () => sideScale() / centerScale(), duration: 1.6, ease: "power1.inOut" }, 3.6);
    tl.to(rig, { rotationX: -7, rotationY: 36, x: rigSideX, y: 0, duration: 1.6, ease: "power1.inOut" }, 3.6);
    tl.fromTo(text1, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.8 }, 4.5);
    // 4. La página sale de la pantalla hacia delante y baja hasta Portafolio; la barra fija aparece al salir del inicio
    tl.fromTo(panel, { z: 0, x: 0, y: 0, scale: 1 }, { z: () => rig.offsetWidth * 0.24, x: () => -rig.offsetWidth * 0.04, y: () => -rig.offsetWidth * 0.14, scale: 1.04, duration: 0.9, ease: "power2.out" }, 5);
    tl.to(laptopScreenRef.current, { yPercent: -71.5, duration: 1.8, ease: "power1.inOut" }, 5.2);
    tl.fromTo(laptopNavRef.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 5.4);
    // 5. Sale la laptop con su texto
    tl.to(laptop, { autoAlpha: 0, scale: 0.94, y: () => sideY() - 40, duration: 0.8 }, 7.2);
    tl.to(text1, { autoAlpha: 0, y: -30, duration: 0.6 }, 7.2);
    // 6. Entra el teléfono al centro y navega por la web hasta Portafolio
    tl.fromTo(phone,
      { autoAlpha: 0, scale: 1.15 / PHONE_BIG, x: phoneX, y: () => phoneY() + 120, rotationY: 0, transformPerspective: 1400 },
      { autoAlpha: 1, scale: 1, x: phoneX, y: phoneY, duration: 1, ease: "power2.out" }, 8);
    tl.fromTo(phoneNavRef.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 8.5);
    tl.to(phoneScreenRef.current, { yPercent: -63, duration: 4.2, ease: "power1.inOut" }, 8.2);
    // 7. Va a su sitio, aparece la tablet detrás y el texto
    // Al ir a su sitio gira en diagonal mirando hacia el texto (menos que la laptop)
    tl.to(phone, { x: 0, y: 0, scale: 1 / PHONE_BIG, rotationY: -18, duration: 1, ease: "power1.inOut" }, 9);
    tl.fromTo(tablet, { autoAlpha: 0, x: -50, scale: 0.94 }, { autoAlpha: 1, x: 0, scale: 1, duration: 1, ease: "power2.out" }, 9.4);
    tl.fromTo(tabletNavRef.current, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.3 }, 10);
    tl.to(tabletScreenRef.current, { yPercent: -71, duration: 2.8, ease: "power1.inOut" }, 9.6);
    tl.fromTo(text2, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.8 }, 9.6);
    // Pausa final antes de soltar la sección
    tl.to({}, { duration: 0.6 }, 12.4);

    return () => {
      intro.kill();
      tl.scrollTrigger?.kill();
      tl.kill();
    };
  }, []);

  // Capa a pantalla completa (debajo de la barra de navegación) dentro del contenedor de la página
  const layer = "absolute inset-x-0 top-20 bottom-6 flex flex-col items-center justify-center gap-8 lg:top-24 lg:bottom-8 lg:grid lg:grid-cols-12 lg:items-center lg:gap-x-12";

  return (
    <section id="paginas-web" className="relative scroll-mt-24 rounded-[28px] border-y-4 border-brand-cream bg-brand-cream shadow-[0_-3px_12px_-3px_rgba(237,234,225,0.45),0_3px_12px_-3px_rgba(237,234,225,0.45),inset_0_6px_8px_-6px_rgba(200,190,165,0.35),inset_0_-6px_8px_-6px_rgba(200,190,165,0.35)] sm:rounded-[40px]">
      <div ref={trackRef} className="relative h-[580vh] lg:h-[650vh]">
        <div ref={stageRef} className="sticky top-0 h-[100lvh] overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_45%_at_50%_55%,rgba(52,101,149,0.07),transparent_70%)]" />

          <div className="relative mx-auto h-full max-w-7xl px-5 sm:px-8">
            <div className="relative h-full">
              {/* Etapa 1: laptop + texto */}
              <div ref={layer1Ref} className={`${layer} lg:pb-20`}>
                <div ref={laptopRef} className="w-full max-w-[560px] lg:col-span-7 lg:max-w-none">
                  <div ref={laptopIntroRef} className="invisible relative aspect-[16/11.5] w-full">
                    <div ref={laptopSizeRef} className="absolute -left-[15%] -top-[15%] w-[130%] lg:-left-[25%] lg:-top-[25%] lg:w-[150%]">
                      <Laptop rigRef={laptopRigRef} lidRef={laptopLidRef} panelRef={laptopPanelRef} screenRef={laptopScreenRef} navRef={laptopNavRef} />
                    </div>
                  </div>
                </div>
                <div ref={text1Ref} className="invisible w-full max-w-xl lg:col-span-5">
                  <TextBlock label={w.label} title={w.desktopTitle} text={w.desktopText} points={w.desktopPoints} />
                </div>
              </div>

              {/* Etapa 2: tablet y teléfono + texto */}
              <div ref={layer2Ref} className={layer}>
                <div className="flex justify-center lg:col-span-7 lg:col-start-6 lg:row-start-1">
                  <div className="relative mr-[23.8%] lg:mr-[22%] h-[38svh] sm:h-[44svh] lg:h-[min(66vh,600px)]">
                    <div ref={tabletRef} className="invisible h-full">
                      <Tablet screenRef={tabletScreenRef} navRef={tabletNavRef} />
                    </div>
                    <div ref={phoneRef} className="invisible absolute -bottom-[17.3%] -right-[34.2%] h-[106.6%]">
                      <Phone screenRef={phoneScreenRef} navRef={phoneNavRef} />
                    </div>
                  </div>
                </div>
                <div ref={text2Ref} className="invisible w-full max-w-xl lg:col-span-5 lg:col-start-1 lg:row-start-1">
                  <TextBlock label={w.label} title={w.mobileTitle} text={w.mobileText} points={w.mobilePoints} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Planes */}
      <div className="mx-auto max-w-7xl px-5 pb-16 sm:px-8 sm:pb-24">
        <Reveal>
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <span className="text-[0.7rem] font-medium uppercase tracking-[0.2em] text-blue-500">{w.label}</span>
            <h2 className="mt-4 font-display text-3xl font-medium tracking-tight text-brand-dark sm:text-5xl"><Emphasis text={w.plansTitle} /></h2>
            <p className="mt-5 text-sm text-gray-600 sm:text-base">{SHOW_PRICES ? w.plansSubtitle : w.plansSubtitleNoPrices}</p>
          </div>
        </Reveal>

        <Reveal>
          <PlansCarousel plans={w.plans} from={w.from} />
        </Reveal>

        {/* Administración mensual y funciones adicionales: texto abierto, sin recuadros */}
        <Reveal>
          <div className="mt-14 grid grid-cols-1 border-y border-gray-200 lg:grid-cols-2">
            <div className="py-10 sm:py-12 lg:pr-14">
              <span className="text-[0.7rem] font-medium uppercase tracking-[0.2em] text-blue-500">{w.careLabel}</span>
              <h3 className="mt-4 font-display text-2xl font-medium tracking-tight text-brand-dark sm:text-3xl">{w.careTitle}</h3>
              <p className="mt-4 max-w-md text-base leading-relaxed text-gray-600">{w.careText}</p>
              {SHOW_PRICES && (
                <p className="mt-6 flex items-baseline gap-2">
                  <span className="text-sm text-gray-500">{w.from}</span>
                  <span className="font-display text-4xl font-bold text-blue-500">{w.carePrice}</span>
                  <span className="text-sm text-gray-500">{w.perMonth}</span>
                </p>
              )}
            </div>
            <div className="border-t border-gray-200 py-10 sm:py-12 lg:border-l lg:border-t-0 lg:pl-14">
              <span className="text-[0.7rem] font-medium uppercase tracking-[0.2em] text-blue-500">{w.extrasLabel}</span>
              <h3 className="mt-4 font-display text-2xl font-medium tracking-tight text-brand-dark sm:text-3xl">{w.extrasTitle}</h3>
              <p className="mt-4 max-w-md text-base leading-relaxed text-gray-600">{w.extrasText}</p>
              <a href="#contacto" className="group mt-6 inline-flex items-center gap-2 border-b border-blue-500/40 pb-1 text-sm font-semibold text-blue-500 transition-colors duration-300 hover:border-blue-500 hover:text-blue-600">
                {w.extrasCta}
                <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
              </a>
            </div>
          </div>
        </Reveal>

        <Reveal>
          <p className="mx-auto mt-10 max-w-2xl text-center text-sm leading-relaxed text-gray-500">{w.plansNote}</p>
        </Reveal>

        <Reveal>
          <div className="mt-10 flex justify-center">
            <a href="#contacto" className="group inline-flex items-center gap-2 rounded-full bg-blue-600 px-8 py-4 text-base font-semibold text-white transition-colors duration-300 hover:bg-blue-500">
              {w.cta}
              <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
            </a>
          </div>
        </Reveal>
      </div>
    </section>
  );
}


type Plan = { name: string; price: string; desc: string; items: string[]; note: string };

// Carrusel de planes: avanza solo uno por uno, el del centro un poco más grande
function PlansCarousel({ plans, from }: { plans: readonly Plan[]; from: string }) {
  const autoplay = useRef(Autoplay({ delay: 3500, stopOnInteraction: false, stopOnMouseEnter: true }));
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true, align: "center" }, [autoplay.current]);
  const [selected, setSelected] = useState(0);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setSelected(emblaApi.selectedScrollSnap());
    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi]);

  // Al usar flechas o puntos se reinicia el conteo del avance automático,
  // así no avanza solo justo después del clic (el "salto" doble)
  const prev = useCallback(() => { if (emblaApi) { emblaApi.scrollPrev(); autoplay.current?.reset(); } }, [emblaApi]);
  const next = useCallback(() => { if (emblaApi) { emblaApi.scrollNext(); autoplay.current?.reset(); } }, [emblaApi]);
  const goTo = useCallback((i: number) => { if (emblaApi) { emblaApi.scrollTo(i); autoplay.current?.reset(); } }, [emblaApi]);

  return (
    <div className="relative">
      <div ref={emblaRef} className="cursor-grab overflow-hidden border-r border-gray-200 active:cursor-grabbing">
        <div className="flex touch-pan-y">
          {plans.map((plan, i) => {
            const active = i === selected;
                        return (
              <div key={plan.name} className="flex min-w-0 flex-[0_0_86%] border-l border-gray-200 sm:flex-[0_0_56%] lg:flex-[0_0_33.3333%]">
                <div
                  className={`flex w-full flex-col bg-brand-cream px-7 py-8 transition-all duration-500 sm:px-9 lg:px-10 ${
                    active ? "scale-100 opacity-100" : "scale-[0.9] opacity-60"
                  }`}
                >
                  <h3 className="font-display text-xl font-semibold text-brand-dark">{plan.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-gray-600">{plan.desc}</p>
                  {SHOW_PRICES && (
                    <p className="mt-6 flex items-baseline gap-2">
                      <span className="text-sm text-gray-500">{from}</span>
                      <span className="font-display text-4xl font-bold text-blue-500">{plan.price}</span>
                    </p>
                  )}
                  <ul className="mt-6 space-y-3 border-t border-gray-200 pt-6">
                    {plan.items.map((item) => (
                      <li key={item} className="flex items-start gap-3 text-sm leading-relaxed text-gray-700">
                        <CheckDot className="mt-1" />
                        {item}
                      </li>
                    ))}
                  </ul>
                  {plan.note && <p className="mt-auto pt-6 text-xs leading-relaxed text-gray-500">{plan.note}</p>}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={prev}
        aria-label="Anterior"
        className="absolute left-0 top-1/2 z-20 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-gray-200 bg-white text-brand-dark shadow-md transition-colors hover:bg-gray-50 md:flex lg:-ml-6"
      >
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button
        type="button"
        onClick={next}
        aria-label="Siguiente"
        className="absolute right-0 top-1/2 z-20 hidden h-12 w-12 -translate-y-1/2 items-center justify-center rounded-full border border-gray-200 bg-white text-brand-dark shadow-md transition-colors hover:bg-gray-50 md:flex lg:-mr-6"
      >
        <ChevronRight className="h-5 w-5" />
      </button>

      <div className="mt-8 flex justify-center gap-2">
        {plans.map((plan, i) => (
          <button
            key={plan.name}
            type="button"
            onClick={() => goTo(i)}
            aria-label={plan.name}
            className={`h-2 rounded-full transition-all duration-300 ${i === selected ? "w-6 bg-blue-500" : "w-2 bg-gray-300"}`}
          />
        ))}
      </div>
    </div>
  );
}

// Muestra en negrita lo que va entre ** ** en el texto
function Emphasis({ text, className = "font-bold" }: { text: string; className?: string }) {
  return (
    <>
      {text.split("**").map((part, i) => (i % 2 ? <strong key={i} className={className}>{part}</strong> : part))}
    </>
  );
}

function CheckDot({ className = "" }: { className?: string }) {
  return (
    <span className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-blue-500 ${className}`}>
      <Check className="h-3 w-3" strokeWidth={3} />
    </span>
  );
}

function TextBlock({ label, title, text, points }: { label: string; title: string; text: string; points: string[] }) {
  return (
    <div>
      <span className="text-xs font-medium uppercase tracking-[0.2em] text-blue-500 sm:text-[0.7rem]">{label}</span>
      <h2 className="mt-3 text-balance font-display text-[2.1rem] font-medium leading-[1.12] text-brand-dark sm:text-4xl lg:text-[2.6rem] xl:text-5xl"><Emphasis text={title} /></h2>
      <p className="mt-4 text-base leading-relaxed text-gray-600">{text}</p>
      {/* En móvil la lista solo se muestra si la pantalla tiene altura suficiente */}
      <ul className="mt-5 hidden space-y-2.5 sm:block [@media(min-height:880px)]:block">
        {points.map((p) => (
          <li key={p} className="flex items-center gap-3 text-[0.95rem] text-gray-700 sm:text-sm">
            <CheckDot />
            {p}
          </li>
        ))}
      </ul>
    </div>
  );
}

// Reflejo suave del vidrio sobre la pantalla
const GLARE = "pointer-events-none absolute inset-0 z-30 bg-[linear-gradient(118deg,rgba(255,255,255,0.13)_0%,rgba(255,255,255,0.04)_38%,transparent_38.5%)]";

// La web dentro de una pantalla: la captura se desplaza y la barra de menú queda fija arriba.
// Las capturas se sirven tal cual (ya están comprimidas y a 2x), sin pasar por el optimizador.
// Captura de la web dentro del dispositivo. En celular y tablet usa una versión reducida (-sm):
// las de tamaño completo ocupan mucha memoria al descomprimirse y hacían ir lenta la animación en Android.
function ScreenImage({ name, width, height, className }: { name: "pc" | "tablet" | "movil"; width: number; height: number; className: string }) {
  return (
    <picture className="block">
      <source media="(max-width: 1023px)" srcSet={`/img/web/landing-${name}-sm.jpg`} />
      <Image src={`/img/web/landing-${name}.jpg`} alt="" width={width} height={height} unoptimized loading="eager" fetchPriority="low" className={className} />
    </picture>
  );
}

function SiteView({ name, width, height, navHeight, sizes, screenRef, navRef, className = "" }: {
  name: "pc" | "tablet" | "movil"; width: number; height: number; navHeight: number; sizes: string; screenRef: Ref; navRef: Ref; className?: string;
}) {
  return (
    <div className={`overflow-hidden ${className}`}>
      <div ref={screenRef} className="absolute inset-x-0 top-0">
        <ScreenImage name={name} width={width} height={height} className="h-auto w-full" />
      </div>
      <div ref={navRef} className="invisible absolute inset-x-0 top-0 z-10">
        <Image src={`/img/web/landing-${name}-nav.png`} alt="" width={width} height={navHeight} sizes={sizes} unoptimized loading="eager" fetchPriority="low" className="h-auto w-full" />
      </div>
    </div>
  );
}

function StatusBar({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden className={`absolute inset-x-0 top-0 z-20 flex items-center justify-between bg-[#070a12] font-semibold text-white ${className}`}>
      <span>10:24</span>
      <span className="flex items-center gap-[0.35em]">
        <Signal className="h-[1.1em] w-[1.1em]" strokeWidth={2.5} />
        <Wifi className="h-[1.1em] w-[1.1em]" strokeWidth={2.5} />
        <BatteryFull className="h-[1.25em] w-[1.25em]" strokeWidth={2} />
      </span>
    </div>
  );
}

// Laptop en perspectiva (3/4): tapa, teclado y trackpad en 3D. La página puede "salir" de la pantalla.
function Laptop({ rigRef, lidRef, panelRef, screenRef, navRef }: { rigRef: Ref; lidRef: Ref; panelRef: Ref; screenRef: Ref; navRef: Ref }) {
  const preserve = "[transform-style:preserve-3d]";
  return (
    <div className="relative aspect-[16/11.5] w-full [container-type:inline-size] [perspective:2210px] lg:[perspective:2550px]">
      <div ref={rigRef} className={`absolute left-[4%] top-[4%] w-[74%] ${preserve}`}>
        {/* Tapa (gira sobre la bisagra) */}
        <div ref={lidRef} className={`relative origin-bottom [transform:rotateX(-7deg)] ${preserve}`}>
          {/* Parte trasera de la tapa con el logo (se ve con la laptop cerrada) */}
          {/* Se dibuja al doble de tamaño y se reduce a la mitad: así el navegador la pinta con el doble de detalle y el logo no se pixela */}
          <div aria-hidden className={`absolute -left-1/2 -top-1/2 flex h-[200%] w-[200%] items-center justify-center rounded-b-[3.2%_5%] ${LID_BACK} [backface-visibility:hidden] [transform:rotateX(180deg)_translateZ(1px)_scale(0.5)]`}>
            <span className="aspect-square w-[19%] bg-[#5d6168] [mask-image:url(/img/logo-circular.svg)] [mask-position:center] [mask-repeat:no-repeat] [mask-size:contain]" />
          </div>
          <div className={`relative rounded-t-[3.2%_5%] bg-gradient-to-b from-[#e4e6ea] via-[#b4b8bf] to-[#9a9ea6] p-[2px] ${preserve}`}>
            <div className={`relative rounded-t-[3.1%_4.9%] bg-[linear-gradient(180deg,#141519,#0a0a0c)] px-[0.9%] pb-[1.1%] pt-[1.5%] ${preserve}`}>
              <span aria-hidden className="absolute left-1/2 top-[0.8%] aspect-square w-[0.9%] -translate-x-1/2 rounded-full bg-[#1d2027] ring-1 ring-[#2c3038]" />
              <div className={`relative aspect-[16/10] ${preserve}`}>
                {/* Lo que queda en la pantalla cuando la página sale: la web atenuada */}
                <div aria-hidden className="absolute inset-0 overflow-hidden rounded-[2px] bg-[#070a12]">
                  <ScreenImage name="pc" width={2880} height={6000} className="h-auto w-full opacity-75" />
                </div>
                {/* La página (se separa de la pantalla hacia delante) */}
                <div ref={panelRef} className="absolute inset-0 flex flex-col overflow-hidden rounded-[3px] bg-[#070a12] shadow-[0_0_0_1px_rgba(255,255,255,0.06),0_30px_60px_-18px_rgba(0,0,0,0.55)]">
                  <div aria-hidden className="relative z-20 flex h-[6%] shrink-0 items-center gap-[1.2%] border-b border-black/40 bg-[#1f2229] px-[1.6%]">
                    <span className="aspect-square h-[34%] rounded-full bg-[#ff5f57]" />
                    <span className="aspect-square h-[34%] rounded-full bg-[#febc2e]" />
                    <span className="aspect-square h-[34%] rounded-full bg-[#28c840]" />
                    <span className="mx-auto flex h-[62%] w-[40%] items-center justify-center gap-[3%] rounded-[4px] bg-[#2c3039] text-[clamp(6px,0.9vw,15px)] text-gray-300">
                      <Lock className="h-[55%] w-auto" />
                      onboardmarketingsolutions.com
                    </span>
                  </div>
                  <SiteView name="pc" width={2880} height={6000} navHeight={162} sizes="(min-width: 1024px) 50vw, 90vw" screenRef={screenRef} navRef={navRef} className="relative flex-1" />
                  <div aria-hidden className={GLARE} />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Base (plana, hacia delante desde la bisagra) */}
        <div aria-hidden className={`absolute left-0 top-full h-[96%] w-full origin-top [transform:rotateX(90deg)] ${preserve}`}>
          {/* Sombra en el suelo */}
          <div className="absolute -inset-[4%] hidden rounded-[8%] bg-slate-900/25 blur-2xl [transform:translateZ(-2.2cqw)] lg:block" />
          {/* En celular, sombra con degradado en vez de desenfoque (el filtro blur en 3D es pesado en Android) */}
          <div className="absolute -inset-[8%] bg-[radial-gradient(closest-side,rgba(15,23,42,0.22),rgba(15,23,42,0.08)_60%,transparent)] [transform:translateZ(-2.2cqw)] lg:hidden" />
          {/* Cubierta de aluminio */}
          <div className="absolute inset-0 rounded-[2%_2%_5%_5%/3%_3%_7%_7%] bg-[linear-gradient(180deg,#c9ccd1_0%,#e3e5e8_18%,#d9dce0_60%,#c4c7cc_100%)] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.6)]">
            {/* Bisagra */}
            <div className="absolute inset-x-[6%] top-0 h-[2.5%] rounded-b-md bg-gradient-to-b from-[#2a2c31] to-[#6d7179]" />
            {/* Teclado */}
            <div className="absolute inset-x-[8%] top-[8%] grid h-[45%] grid-cols-[repeat(14,1fr)] grid-rows-6 gap-[0.6%] rounded-[1.2%] bg-[#2a2d33] p-[0.9%] shadow-[inset_0_1px_3px_rgba(0,0,0,0.6)]">
              {Array.from({ length: 70 }).map((_, i) => (
                <span key={i} className="rounded-[2px] bg-[linear-gradient(180deg,#1a1c21,#0e0f12)] shadow-[0_1px_0_rgba(255,255,255,0.08)]" />
              ))}
              {[0, 1, 2, 3].map((i) => <span key={`l${i}`} className="rounded-[2px] bg-[linear-gradient(180deg,#1a1c21,#0e0f12)] shadow-[0_1px_0_rgba(255,255,255,0.08)]" />)}
              <span className="col-span-6 rounded-[2px] bg-[linear-gradient(180deg,#1a1c21,#0e0f12)] shadow-[0_1px_0_rgba(255,255,255,0.08)]" />
              {[0, 1, 2, 3].map((i) => <span key={`r${i}`} className="rounded-[2px] bg-[linear-gradient(180deg,#1a1c21,#0e0f12)] shadow-[0_1px_0_rgba(255,255,255,0.08)]" />)}
            </div>
            {/* Trackpad */}
            <div className="absolute bottom-[7%] left-1/2 h-[32%] w-[40%] -translate-x-1/2 rounded-[3%/5%] bg-[linear-gradient(180deg,#cfd2d7,#c3c6cb)] shadow-[inset_0_0_0_1px_rgba(0,0,0,0.08),inset_0_1px_2px_rgba(0,0,0,0.08)]" />
          </div>
          {/* Grosor de la base: capas con la misma forma redondeada apiladas hacia abajo (el canto sigue las esquinas) */}
          {EDGE_LAYERS.map((color, i) => (
            <div key={i} className="absolute inset-0 rounded-[2%_2%_5%_5%/3%_3%_7%_7%]" style={{ background: color, transform: `translateZ(-${(i + 1) * 0.1}cqw)` }} />
          ))}
        </div>
      </div>
    </div>
  );
}

// Tonos del canto de la base, de arriba (más claro) hacia abajo (más oscuro)
const EDGE_LAYERS = Array.from({ length: 16 }, (_, i) => {
  const t = i / 15;
  const mix = (a: number, b: number) => Math.round(a + (b - a) * t);
  return `rgb(${mix(194, 122)},${mix(197, 126)},${mix(202, 134)})`;
});

const LID_BACK = "bg-[linear-gradient(160deg,#e6e8eb_0%,#cfd2d7_35%,#dadde1_60%,#bfc3c9_100%)] shadow-[inset_0_0_0_2px_rgba(255,255,255,0.55),inset_0_-4px_12px_rgba(0,0,0,0.12)]";

const METAL = "bg-[linear-gradient(145deg,#e3e5e8_0%,#8d929a_22%,#d2d5d9_48%,#757a82_74%,#c4c7cc_100%)]";

function Tablet({ screenRef, navRef }: { screenRef: Ref; navRef: Ref }) {
  return (
    <div className={`relative aspect-[820/1180] h-full rounded-[7%/4.9%] ${METAL} p-[0.9%] shadow-[0_40px_70px_-30px_rgba(15,23,42,0.5),0_10px_24px_-12px_rgba(15,23,42,0.25)]`}>
      <span aria-hidden className="absolute -right-[0.6%] top-[9%] h-[6%] w-[0.8%] rounded-[1px] bg-gradient-to-r from-[#7f848c] via-[#c9ccd1] to-[#9aa0a8]" />
      <div className="relative h-full rounded-[6.3%/4.4%] bg-black p-[3.6%]">
        {/* Cámara frontal */}
        <span aria-hidden className="absolute left-1/2 top-[1.4%] h-[0.9%] aspect-square -translate-x-1/2 rounded-full bg-[#141b2b] ring-1 ring-[#1f2a40]" />
        <div className="relative h-full overflow-hidden rounded-[2.6%/1.8%] bg-[#070a12]">
          <StatusBar className="h-[3%] px-[4%] text-[clamp(5px,0.85vh,9px)]" />
          <SiteView name="tablet" width={1640} height={7800} navHeight={162} sizes="(min-width: 1024px) 440px, 60vw" screenRef={screenRef} navRef={navRef} className="absolute inset-x-0 bottom-0 top-[3%]" />
          <div aria-hidden className={GLARE} />
        </div>
      </div>
    </div>
  );
}

function Phone({ screenRef, navRef }: { screenRef: Ref; navRef: Ref }) {
  const button = "absolute w-[1.4%] rounded-[1px] bg-gradient-to-r from-[#7f848c] via-[#c9ccd1] to-[#9aa0a8]";
  return (
    <div className="relative aspect-[9.7/19.5] h-full">
      {/* Botones laterales */}
      <span aria-hidden className={`${button} -left-[0.9%] top-[17%] h-[4.5%]`} />
      <span aria-hidden className={`${button} -left-[0.9%] top-[25%] h-[8.5%]`} />
      <span aria-hidden className={`${button} -left-[0.9%] top-[35.5%] h-[8.5%]`} />
      <span aria-hidden className={`${button} -right-[0.9%] top-[28%] h-[13%]`} />

      {/* Marco metálico */}
      <div className={`relative h-full rounded-[15%/7%] ${METAL} p-[1.3%] shadow-[0_40px_70px_-28px_rgba(15,23,42,0.6),0_10px_24px_-10px_rgba(15,23,42,0.35)]`}>
        {/* Marco negro */}
        <div className="relative h-full rounded-[14%/6.5%] bg-black p-[3%]">
          {/* Pantalla */}
          <div className="relative h-full overflow-hidden rounded-[11.5%/5.3%] bg-[#070a12]">
            <StatusBar className="h-[5.8%] px-[9%] pt-[1%] text-[clamp(6px,1.1vh,11px)]" />
            {/* Isla de la cámara */}
            <span aria-hidden className="absolute left-1/2 top-[1.5%] z-30 h-[3.6%] w-[31%] -translate-x-1/2 rounded-full bg-black">
              <span className="absolute right-[12%] top-1/2 aspect-square h-[45%] -translate-y-1/2 rounded-full bg-[#141b2b] ring-1 ring-[#1f2a40]" />
            </span>
            <SiteView name="movil" width={780} height={10000} navHeight={130} sizes="(min-width: 1024px) 280px, 35vw" screenRef={screenRef} navRef={navRef} className="absolute inset-x-0 bottom-0 top-[5.8%]" />
            <div aria-hidden className={GLARE} />
          </div>
        </div>
      </div>
    </div>
  );
}
