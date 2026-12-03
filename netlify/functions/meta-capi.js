/* ══════════════════════════════════════════════════════════════════════
   CONVERSIONS API DE META · eventos desde el servidor
   ══════════════════════════════════════════════════════════════════════

   Qué hace: recibe los eventos que le manda index.html (visitas y clics
   al botón de compra) y los reenvía a Meta desde el servidor de Netlify.

   Por qué existe: los bloqueadores de anuncios y la configuración de
   privacidad del iPhone tumban buena parte de los eventos que salen del
   navegador. Estos salen del servidor y nadie los puede bloquear, así que
   Meta recibe el dato completo y tus campañas optimizan mejor.

   No se cuentan doble: cada evento lleva el mismo `event_id` que el del
   navegador, y Meta descarta el repetido automáticamente.

   ⚠️  EL TOKEN NO VA EN ESTE ARCHIVO.
   Se configura una sola vez en Netlify:
     Site configuration → Environment variables → Add a variable
       Key:   META_CAPI_TOKEN
       Value: (el token largo que empieza por EAAbr9cva...)
   Sin esa variable la función responde con un error claro y la página
   sigue funcionando normal — solo se pierden los eventos del servidor.
   ══════════════════════════════════════════════════════════════════════ */

const PIXEL_ID = '963802453145302';

// Meta saca una versión nueva de su API cada pocos meses. Si algún día
// caduca, se cambia aquí o con la variable META_API_VERSION en Netlify,
// sin tocar el código.
const VERSION = process.env.META_API_VERSION || 'v23.0';

// Solo estos eventos se aceptan. Evita que alguien que descubra la
// dirección de la función se ponga a inventarle eventos a tu píxel.
const EVENTOS_VALIDOS = ['PageView', 'InitiateCheckout', 'ViewContent', 'Lead', 'ClicComprar'];

function responder(codigo, datos) {
  return {
    statusCode: codigo,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(datos)
  };
}

exports.handler = async function (peticion) {
  if (peticion.httpMethod !== 'POST') {
    return responder(405, { error: 'Solo se acepta POST' });
  }

  const token = process.env.META_CAPI_TOKEN;
  if (!token) {
    // Ayuda para diagnosticar: dice QUE nombres parecidos si ve, sin
    // revelar ningun valor. Distingue "no la guardaste" de "la guardaste
    // con otro nombre" o "el scope no incluye Functions".
    const parecidas = Object.keys(process.env).filter(function (n) {
      return /META|CAPI|PIXEL|TOKEN/i.test(n);
    });
    return responder(500, {
      error: 'Falta la variable de entorno META_CAPI_TOKEN en Netlify',
      nombres_parecidos_que_veo: parecidas,
      pista: parecidas.length
        ? 'Existe algo parecido: revisa que el nombre sea exactamente META_CAPI_TOKEN'
        : 'No veo ninguna variable parecida: o no se guardo, o su scope no incluye Functions, o el deploy publicado es anterior a la variable'
    });
  }

  let datos;
  try {
    datos = JSON.parse(peticion.body || '{}');
  } catch (e) {
    return responder(400, { error: 'El cuerpo no es JSON válido' });
  }

  if (EVENTOS_VALIDOS.indexOf(datos.event_name) === -1) {
    return responder(400, { error: 'Evento no permitido: ' + datos.event_name });
  }

  const cabeceras = peticion.headers || {};

  // IP real de quien visita. Netlify la entrega en su propia cabecera;
  // x-forwarded-for es el respaldo estándar.
  const ip =
    cabeceras['x-nf-client-connection-ip'] ||
    (cabeceras['x-forwarded-for'] || '').split(',')[0].trim() ||
    undefined;

  // Estos datos NO se cifran: Meta pide en texto plano la IP, el
  // navegador y las cookies del píxel. Lo que sí habría que cifrar con
  // SHA-256 son correo y teléfono, y aquí no se recoge ninguno de los dos.
  const user_data = {
    client_ip_address: ip,
    client_user_agent: cabeceras['user-agent'] || undefined
  };
  if (datos.fbp) user_data.fbp = datos.fbp;
  if (datos.fbc) user_data.fbc = datos.fbc;

  // Valor y divisa del evento. Meta los pide para poder calcular el retorno
  // de cada anuncio; sin ellos marca el evento como incompleto en el panel de
  // diagnostico y no puede optimizar las campanas por ingresos.
  // Se filtra a mano en vez de reenviar lo que llegue: este endpoint es
  // publico, y no conviene dejar que cualquiera invente campos.
  const permitidosCustom = ['value', 'currency', 'content_name', 'content_type', 'content_ids'];
  const custom_data = {};
  const entrante = datos.custom_data || {};
  permitidosCustom.forEach(function (campo) {
    if (entrante[campo] !== undefined) custom_data[campo] = entrante[campo];
  });

  const evento = {
    event_name: datos.event_name,
    event_time: Math.floor(Date.now() / 1000),
    event_id: String(datos.event_id || ''),
    event_source_url: datos.event_source_url,
    action_source: 'website',
    user_data: user_data
  };
  if (Object.keys(custom_data).length) evento.custom_data = custom_data;

  const envio = {
    access_token: token,
    data: [evento]
  };

  // Para probar en Events Manager → Test Events. Se pone la variable
  // META_TEST_EVENT_CODE en Netlify mientras pruebas, y se borra después:
  // mientras esté puesta, los eventos entran como prueba y no cuentan.
  if (process.env.META_TEST_EVENT_CODE) {
    envio.test_event_code = process.env.META_TEST_EVENT_CODE;
  }

  try {
    const r = await fetch(
      'https://graph.facebook.com/' + VERSION + '/' + PIXEL_ID + '/events',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(envio)
      }
    );

    const respuestaMeta = await r.text();

    if (!r.ok) {
      // Queda en los logs de Netlify (Functions → meta-capi) por si hay
      // que revisar qué contestó Meta.
      console.error('Meta respondió ' + r.status + ': ' + respuestaMeta);
      return responder(502, { ok: false, meta: respuestaMeta });
    }

    return responder(200, { ok: true, meta: respuestaMeta });
  } catch (e) {
    console.error('No se pudo contactar a Meta:', e);
    return responder(502, { ok: false, error: 'No se pudo contactar a Meta' });
  }
};
