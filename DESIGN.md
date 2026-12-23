# Sistema de diseño de Umbral

El símbolo une un arco, una estrella de cuatro puntas y los escalones que conducen al portal. La marca aparece al entrar y en el encabezado. El dado de veinte caras identifica la actividad de la mesa. Los paisajes aparecen en el acceso, el inicio y las portadas de grupo. La ficha y las herramientas de juego mantienen fondos uniformes para que destaquen los datos.

## Tipografía y color

**Cinzel** identifica la marca. **Lora** se usa en los títulos y las citas del diario. **DM Sans** se usa en los controles, las estadísticas con cifras tabulares y el texto de lectura. La aplicación sirve las fuentes desde el mismo origen.

El tema inicial es oscuro. Una preferencia guardada tiene prioridad y se aplica antes de cargar React. Las vistas comparten las variables de [index.css](web/src/index.css).

| Variable de color | Oscuro    | Claro     | Uso                                |
| ----------------- | --------- | --------- | ---------------------------------- |
| `canvas`          | `#0C1118` | `#F3F5F7` | Fondo general                      |
| `surface`         | `#141C25` | `#FFFFFF` | Paneles y menús                    |
| `layer`           | `#202C38` | `#E6ECF1` | Elementos elevados o seleccionados |
| `ink`             | `#F5F2EA` | `#172432` | Texto principal                    |
| `ink-muted`       | `#A4AFBD` | `#506072` | Etiquetas y metadatos              |
| `accent`          | `#ECC07A` | `#805017` | Acción principal, enlaces y foco   |
| `on-accent`       | `#19150F` | `#FFFFFF` | Texto sobre el botón principal     |
| `danger`          | `#FF9A94` | `#AA322E` | Errores y acciones destructivas    |
| `moss`            | `#7FD8B6` | `#17684D` | Confirmaciones y sesión activa     |

Sobre imágenes se mantienen el marfil y el dorado en ambos temas. Un degradado oscuro protege la zona de lectura. Las [ilustraciones](docs/arte-umbral.md) son decorativas y el nombre del grupo se muestra como texto.

## Navegación y controles

- La primera barra enlaza Inicio, Grupos y Mis personajes. Dentro de una campaña, la segunda barra mantiene a mano el grupo, el diario, los mapas, la música, los enemigos y el chat. La ruta activa combina color y subrayado.
- En escritorio, el chat deja espacio a la ficha cuando caben los dos. En tableta se superpone y en móvil se abre desde abajo. La música conserva sus controles al cambiar de vista.
- Cada vista distingue la carga, los errores y la ausencia de contenido. En un grupo nuevo, el mensaje de bienvenida debe orientar según los permisos del miembro.
- Los botones principales usan el acento sólido. Para acciones secundarias se usa un borde o un icono con nombre accesible. Las acciones destructivas llevan un texto de confirmación concreto.

## Verificación

Probar ambos temas con teclado y pantalla táctil. Revisar el foco, las etiquetas de formulario, los nombres largos y los títulos con varias líneas. Mantener el contraste de lectura en al menos 4,5 a 1 y respetar la preferencia de movimiento reducido. Comprobar la ficha con el chat abierto y la barra de música visible.
