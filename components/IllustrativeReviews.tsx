"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play, Quote } from "lucide-react";

const examples = [
  { text: "Nos gustó la claridad para revisar el plano y definir los detalles de fabricación.", service: "Fabricación metalmecánica" },
  { text: "La comunicación durante el proceso nos ayudó a entender cada etapa del trabajo.", service: "Corte y plegado" },
  { text: "Valoramos la atención a las terminaciones y la disposición para resolver nuestras dudas.", service: "Soldadura industrial" },
];

export default function IllustrativeReviews() {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.matches) setPlaying(false);
    const onChange = () => { if (motion.matches) setPlaying(false); };
    motion.addEventListener("change", onChange);
    return () => motion.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!playing || hovered || focused) return;
    const timer = window.setInterval(() => setIndex(i => (i + 1) % examples.length), 6000);
    return () => window.clearInterval(timer);
  }, [playing, hovered, focused]);

  const move = (direction: number) => setIndex(i => (i + direction + examples.length) % examples.length);

  return (
    <section
      aria-labelledby="illustrative-reviews-title"
      aria-roledescription="carrusel"
      className="bg-[#f7f5f2] py-14 text-[#252729] sm:py-20"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
    >
      <div className="container-custom grid gap-8 px-5 sm:px-8 lg:grid-cols-[.8fr_1.2fr] lg:items-center lg:gap-16 lg:px-10">
        <div>
          <p className="text-xs font-bold tracking-[.16em] text-[#9c4800]">EXPERIENCIA DE SERVICIO</p>
          <h2 id="illustrative-reviews-title" className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Lo que importa en cada proyecto</h2>
          <p className="mt-3 max-w-md text-sm leading-6 text-[#525b61]">Ejemplos ficticios de valoraciones. No corresponden a testimonios de clientes reales.</p>
        </div>
        <div className="border border-[#ddd6ce] bg-white p-6 sm:p-8">
          <Quote aria-hidden="true" className="h-7 w-7 text-[#ad5100]" />
          <div key={index} aria-live={playing ? "off" : "polite"} className="mt-4">
            <blockquote className="text-xl font-medium leading-relaxed sm:text-2xl">“{examples[index].text}”</blockquote>
            <p className="mt-4 text-sm text-[#525b61]">Ejemplo ficticio · {examples[index].service}</p>
          </div>
          <div className="mt-6 flex items-center gap-2 border-t border-[#e5e0da] pt-4">
            <span className="mr-auto text-sm text-[#525b61]">{index + 1} de {examples.length}</span>
            <button type="button" onClick={() => setPlaying(p => !p)} aria-label={playing ? "Pausar carrusel" : "Reproducir carrusel"} className="inline-flex h-11 w-11 items-center justify-center border border-[#ddd6ce] hover:bg-[#f7f5f2] focus-visible:outline-2 focus-visible:outline-[#ad5100]">{playing ? <Pause size={18} /> : <Play size={18} />}</button>
            <button type="button" onClick={() => move(-1)} aria-label="Valoración anterior" className="inline-flex h-11 w-11 items-center justify-center border border-[#ddd6ce] hover:bg-[#f7f5f2] focus-visible:outline-2 focus-visible:outline-[#ad5100]"><ChevronLeft size={20} /></button>
            <button type="button" onClick={() => move(1)} aria-label="Valoración siguiente" className="inline-flex h-11 w-11 items-center justify-center border border-[#ddd6ce] hover:bg-[#f7f5f2] focus-visible:outline-2 focus-visible:outline-[#ad5100]"><ChevronRight size={20} /></button>
          </div>
        </div>
      </div>
    </section>
  );
}
