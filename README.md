[![ko-fi](https://ko-fi.com/img/githubbutton_sm.svg)](https://ko-fi.com/B0B83H7BQ)

# Runecairn para Foundry VTT

> **No oficial.** Sistema hecho por un aficionado, sin relación con la editorial. *Runecairn* y sus textos pertenecen a sus autores y editoriales; para jugar necesitas los manuales originales. El sistema lo recuerda al iniciar un mundo.

[![Última versión](https://img.shields.io/github/v/release/elfonochasis/foundryvtt_runecairn?label=versi%C3%B3n)](https://github.com/elfonochasis/foundryvtt_runecairn/releases/latest)
![Foundry v13–v14](https://img.shields.io/badge/Foundry-v13%20%E2%80%93%20v14-orange)
[![Descargas](https://img.shields.io/github/downloads/elfonochasis/foundryvtt_runecairn/total?label=descargas)](https://github.com/elfonochasis/foundryvtt_runecairn/releases)

Sistema no oficial para jugar a *Runecairn*, el juego de fantasía nórdica de Colin Le Sueur, en **Foundry VTT v14**, compatible con v13. Interfaz y compendios en **español e inglés**. [English below](#english).

![Hoja de Aventurero](docs/capturas/hoja.jpg)

## Instalación

En Foundry VTT: **Configuración → Sistemas de juego → Instalar sistema** y pega la URL de manifiesto:

```
https://github.com/elfonochasis/foundryvtt_runecairn/releases/latest/download/system.json
```

Cada commit en `main` publica una versión nueva y Foundry avisa de la actualización.

**[Guía de uso](docs/wiki/Home.md):** primera partida, hoja, combate, panel del Guardián y ajustes.

La [wiki](https://github.com/elfonochasis/foundryvtt_runecairn/wiki) explica cómo se usa el sistema en Foundry: la hoja, las tiradas, las herramientas del director y los ajustes.

## La hoja

- **Clic** tira al momento; **Mayús+clic** abre las opciones (ventaja, desventaja, ignorar la Defensa).
- **La vitrina** enseña los huecos del inventario. Clic en un hueco libre añade Fatiga y clic en una estela al rojo la quita. Las piezas pequeñas, que no ocupan hueco, van debajo.
- **Equipar** aplica las reglas: un objeto clave, una armadura de cada tipo, dos anillos, y avisa si no cumples el requisito. Las habilidades salen solas de lo que llevas.
- La Resiliencia admite `-3` o `+2`.
- **Arrastra** armas, conjuros y objetos a la barra de macros.

![Guerrera con estados y almas caídas](docs/capturas/hoja-guerrera.jpg)

**Creación guiada** en el orden del manual, con todo al azar si quieres.

![Creación](docs/capturas/creacion.jpg)

## Automatizaciones

![Tarjetas de chat](docs/capturas/chat.jpg)

- **Ataques** contra los objetivos marcados: ventaja con dos armas o a dos manos, resistencias, debilidades e inmunidades, explosivos con una tirada por objetivo y golpes atroces con su efecto.
- **Reacciones** desde la tarjeta del golpe: Rodar, Retirarse y las de tu equipo, con su Fatiga y lo que pasa si fallas.
- **Daño:** Defensa, Resiliencia, Fuerza, tirada contra daño crítico, presagio al quedar justo a 0 y caída. El Guardián puede deshacerlo.
- **Turnos:** toxina, hemorragia, regeneración, rabia, reposición y estados de un turno. Sorpresa al tirar iniciativa.
- **Hoguera:** recupera, gasta almas, quema el fardo y levanta a los enemigos caídos que renacen.
- **Muerte:** despiertas con 1 de Vigor menos y tus almas quedan donde caíste, con una oportunidad de recuperarlas.

![Diálogos](docs/capturas/dialogos.jpg)

## Fuego del Guardián

En los controles de ficha: el grupo de un vistazo, el **generador de descensos** completo y el **oráculo** (favor o pesar, runas, dado del destino y presagios), que también pueden usar los jugadores.

![Fuego del Guardián](docs/capturas/mesa.jpg)

## Compendios

En los dos idiomas: 6 clases, 68 objetos, 62 conjuros, las **110 criaturas** del Bestiario, Lind y los cuatro invasores, 51 tablas y una pantalla de reglas. Solo ves los de tu idioma; un ajuste muestra ambos.

![Bestiario](docs/capturas/monstruos.jpg)

## Cómo resuelve el sistema lo que el manual deja abierto

- **Cifras distintas.** Quebrantar, Piedra gris, Parada, Puñalada trapera y Sanar no valen lo mismo en las páginas de clase que en las listas. Un ajuste elige; por defecto, las páginas de clase.
- **Tirada contra daño crítico:** se pasa con igual o menos, como cualquier otra.
- **Introspección:** si empatas con tu Vigor no pasa nada; el manual solo habla de sacar más o menos.
- **Maldito:** la mitad de la Resiliencia se redondea hacia abajo.
- **Veneno:** el manual no da la cifra. El sistema avisa cada turno y el daño lo pone el Guardián.
- **Perder una extremidad:** si el monstruo no dice cuál, se marca un brazo.
- **«Pummel»**, en la tabla de armas, es la Ráfaga de la lista de habilidades.
- **Iniciativa:** el juego no la tiene. El Aventurero va antes, salvo que lo sorprendan y falle su tirada de Destreza.

La aventura *Beneath the Broken Sword* no va incluida: no he encontrado una licencia abierta para su texto.

## Errores y otros sistemas

En la pestaña de ajustes de Foundry, **Soporte y comunidad** abre una incidencia con el diagnóstico ya escrito y enseña el resto de sistemas. También en [Incidencias](https://github.com/elfonochasis/foundryvtt_runecairn/issues) y en el [recopilatorio](https://github.com/elfonochasis/recopilatorio_foundryvtt).

## Traducir

Todo el texto del sistema está en `lang/es.json`. Para traducirlo, copia ese archivo como `lang/xx.json` (con el código del idioma), traduce los textos sin tocar las claves ni lo que va entre llaves, como `{nombre}`, y añádelo a `languages` en `system.json`. Los pasos y detalles están en la [wiki](https://github.com/elfonochasis/foundryvtt_runecairn/wiki/Traducir). Las traducciones son bienvenidas como *pull request*.

## Licencias

Código MIT. Texto del juego CC BY-SA 4.0, © Colin Le Sueur, By Odin's Beard RPG. Ilustraciones de Kim Diaz Holm, CC BY 4.0, y grabados de dominio público. Detalle en [`LICENSE.txt`](LICENSE.txt) y [`assets/CREDITOS.md`](assets/CREDITOS.md). [Página oficial de Runecairn](https://runecairn.com).

---

## English

Unofficial system for *Runecairn*, Colin Le Sueur's Norse fantasy RPG, for **Foundry VTT v14**, compatible with v13. The interface and every compendium come in English and Spanish; you only see the ones in your language.

Install it from **Setup → Game Systems → Install System** with this manifest:

```
https://github.com/elfonochasis/foundryvtt_runecairn/releases/latest/download/system.json
```

It covers guided creation, attacks with resistances and dire strikes, reactions from the chat card, critical damage and omens, Fatigue that fills your inventory slots, bonfires, souls and death, spells, relics and rings, the 110 creatures of the Bestiary, the delve generator and the rune oracle. **Click** rolls at once; **Shift+click** opens the options.

![English sheet](docs/capturas/sheet-en.jpg)

Where the manual gives two figures for the same skill, a setting lets you choose. *Beneath the Broken Sword* is not included, as I found no open licence for its text.

Report bugs from **Support and community** in Foundry's settings tab, or in [Issues](https://github.com/elfonochasis/foundryvtt_runecairn/issues).
