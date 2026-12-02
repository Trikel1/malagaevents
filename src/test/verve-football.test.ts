import { describe, it, expect } from "vitest";
import {
  parseVerveClubScheduleHtml,
  VERVE_MALAGA_CLUBS,
} from "../../supabase/functions/_shared/sports-sync/verveFootball";

describe("parseVerveClubScheduleHtml", () => {
  const nowMs = Date.parse("2026-12-02T16:00:00Z");

  it("keeps upcoming home matches, skips away and past matches, and normalizes unconfirmed times", () => {
    const html = `
      <h2>Próximos partidos del Antequera CF</h2>
      <ul class="partidos">
        <li class="partido">
          <time class="cuando" data-hora-local datetime="2026-12-06T16:00:00+01:00">
            <span class="dia">domingo 6 de diciembre</span>
            <span class="hora">16:00</span>
          </time>
          <div class="cruce">
            <span class="lv">vs</span>
            <strong><a href="/equipo/ce-europa-1668">CE Europa</a></strong>
          </div>
          <div class="detalle">
            <span>Primera Federación Grupo II · Jornada 15</span>
            <span><svg class="ico"><use href="#i-pin"></use></svg> Estadio El Maulí, Antequera</span>
            <span class="tv">FANPlay</span>
          </div>
        </li>
        <li class="partido">
          <time class="cuando" data-hora-local datetime="2026-12-13T16:00:00+01:00">
            <span class="hora">16:00</span>
          </time>
          <div class="cruce">
            <span class="lv">@</span>
            <strong><a href="/equipo/nastic">Gimnàstic de Tarragona</a></strong>
          </div>
          <div class="detalle"><span>Primera Federación Grupo II · Jornada 16</span></div>
        </li>
        <li class="partido">
          <time class="cuando" data-hora-local data-provisional datetime="2026-12-20T01:00:00+01:00">
            <span class="hora por-confirmar">Hora por confirmar</span>
          </time>
          <div class="cruce">
            <span class="lv">vs</span>
            <strong><a href="/equipo/aguilas">CDA Águilas FC</a></strong>
          </div>
          <div class="detalle"><span>Primera Federación Grupo II · Jornada 17</span></div>
        </li>
      </ul>
      <h2>Últimos partidos</h2>
      <ul class="partidos">
        <li class="partido">
          <time class="cuando" datetime="2026-11-21T16:30:00+01:00"></time>
          <div class="cruce"><span class="lv">vs</span><strong>Juventud Torremolinos CF</strong></div>
        </li>
      </ul>
    `;

    const matches = parseVerveClubScheduleHtml(html, VERVE_MALAGA_CLUBS.antequeracf, nowMs);
    expect(matches).toHaveLength(2);
    expect(matches[0]).toEqual({
      title: "Antequera CF vs CE Europa",
      teams: "Antequera CF vs CE Europa",
      date: "2026-12-06T16:00:00+01:00",
      venue: "Estadio El Maulí",
      city: "Antequera",
      address: "Calle Antonio Ladrón de Guevara, s/n, 29200 Antequera",
      competition: "Primera Federación Grupo II · Jornada 15",
      sport: "futbol",
      tickets_url: "https://antequeracf.compralaentrada.com/",
    });
    expect(matches[1].title).toBe("Antequera CF vs CDA Águilas FC");
    expect(matches[1].date).toBe("2026-12-20T00:00:00Z");
  });

  it("treats midnight UTC (01:00+01:00 or 02:00+02:00) without data-provisional as unconfirmed time", () => {
    const html = `
      <h2>Próximos partidos del Marbella FC</h2>
      <ul class="partidos">
        <li class="partido">
          <time class="cuando" datetime="2026-12-13T12:00:00+01:00"><span class="hora">12:00</span></time>
          <div class="cruce"><span class="lv">vs</span><strong>Ciudad Lucena</strong></div>
          <div class="detalle"><span>Segunda Federación - Grupo 4 · Jornada 15</span></div>
        </li>
        <li class="partido">
          <time class="cuando" datetime="2027-02-14T01:00:00+01:00"><span class="hora">01:00</span></time>
          <div class="cruce"><span class="lv">vs</span><strong>CA Antoniano</strong></div>
          <div class="detalle"><span>Segunda Federación - Grupo 4 · Jornada 22</span></div>
        </li>
        <li class="partido">
          <time class="cuando" datetime="2027-04-04T02:00:00+02:00"><span class="hora">02:00</span></time>
          <div class="cruce"><span class="lv">vs</span><strong>Tenerife B</strong></div>
          <div class="detalle"><span>Segunda Federación - Grupo 4 · Jornada 29</span></div>
        </li>
      </ul>
    `;

    const matches = parseVerveClubScheduleHtml(html, VERVE_MALAGA_CLUBS.marbellafc, nowMs);
    expect(matches.map((m) => [m.title, m.date, m.venue, m.city])).toEqual([
      ["Marbella FC vs Ciudad Lucena", "2026-12-13T12:00:00+01:00", "Banús Football Center", "Marbella"],
      ["Marbella FC vs CA Antoniano", "2027-02-14T00:00:00Z", "Banús Football Center", "Marbella"],
      ["Marbella FC vs Tenerife B", "2027-04-04T00:00:00Z", "Banús Football Center", "Marbella"],
    ]);
  });
});