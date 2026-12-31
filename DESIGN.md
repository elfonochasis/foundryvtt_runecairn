# Diseño

**Objeto:** el ajuar de un túmulo, expuesto sobre negro. Lo que llevas está grabado a buril, como en un libro de antigüedades de 1889, la misma mano que las láminas del manual.

- **Regla principal:** ninguna pieza dibujada por nosotros. Los objetos salen de *The Viking Age*; las criaturas, de Kim Diaz Holm, H. J. Ford y otros grabadores. Si falta una pieza, se busca en un libro antes de inventarla.
- **Paleta:** negro `#121113`, vitrina `#1a181a`, línea `#3d393a`, hueso `#efe8d8`, ceniza `#b8b0a1`, brasa `#f0673a`, escarcha `#9cc0d8`. La brasa es lo que se tira, la Fatiga, el fuego y el peligro; la escarcha, magia, almas y efectos favorables. Nada más lleva color.
- **Pieza protagonista:** las armas, tendidas de lado a lado de la hoja. Se pulsa el arma o su dado para atacar, y sus habilidades van en la misma línea.
- **Inventario:** una vitrina de diez huecos. Lo voluminoso ocupa dos, la Fatiga son estelas al rojo y los huecos libres quedan vacíos.
- **Retratos y láminas:** sin marco ni difuminado. Salen a sangre por la esquina de la ventana, su negro es el negro de la hoja y el borde se deshace en trazos de buril (`assets/orillas/`, generadas con `tools/orillas.py`). Las imágenes de fondo claro (`rc-clara`, detectadas por `aclarar()`) se entintan sobre el resplandor de la hoguera.
- **Encuadre:** el protagonista queda a la izquierda, entero y lejos de los datos. Las láminas propias llevan el suyo en `ENCUADRES` (`module/config.mjs`); las del jugador usan el general.
- **Formas de cada dato:** Defensa en el escudo, hidromiel en el cuerno, descansar en el caldero sobre brasas, Vigor en llamas pequeñas.
- **Tipografía:** IM Fell Double Pica para todo, versalitas para rótulos, cursiva para lo secundario. El 1 es de EB Garamond, porque el de Fell parece una I. Noto Sans Runic para las runas.
- **Bordes:** filetes de 1 px y rejilla compartida. Sin esquinas redondas, sin tarjetas sueltas, sin texturas en mosaico.
- **Monstruos:** la lámina llena la cabecera y el nombre se apoya en su sombra.
- **Chat:** el dado es la cifra, grande. Brasa, fallo o golpe atroz (este, además, subrayado); escarcha, éxito; pequeño y tachado, el descartado.
- **Scroll vertical** único. Por debajo de 860 px la vitrina pasa a cuatro columnas; por debajo de 640 px la cabecera se apila.
- Letra mínima de 15 px. Ningún estado depende solo del color. Sin transiciones si el sistema pide reducir el movimiento.
- **Descartado:** los dibujos vectoriales propios (sierpe, cuerno, escudo, piedras), la fuente propia y la textura de granito: chocaban con los grabados.
