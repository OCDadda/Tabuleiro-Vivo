/**
 * Termos de Uso, Política de Privacidade e Política de Reembolso.
 *
 * O texto fica aqui por idioma (e não no catálogo de traduções) porque são
 * documentos longos, revisados como um todo. Os campos entre colchetes
 * (responsável, documento, e-mail de contato) precisam ser preenchidos antes de
 * ligar os pagamentos — e o texto final deve passar por um advogado.
 */
import { getLang, type Lang } from '../../i18n';
import { hrefFor } from '../router';

export type LegalPage = 'termos' | 'privacidade' | 'reembolso';

/** Quem responde pelo serviço. Preencha antes de abrir as vendas. */
const OWNER = {
  name: '[Nome do responsável ou da empresa]',
  doc: '[CPF/CNPJ]',
  email: '[e-mail de contato]',
};
const UPDATED = '2026-12-04';

interface Doc {
  title: string;
  intro: string;
  sections: { h: string; p: string[] }[];
}

type Docs = Record<LegalPage, Doc>;

const PT: Docs = {
  termos: {
    title: 'Termos de Uso',
    intro: `O Tabuleiro Vivo é um jogo de xadrez on-line mantido por ${OWNER.name} (${OWNER.doc}). Ao usar o site você concorda com estes termos.`,
    sections: [
      {
        h: '1. O serviço',
        p: [
          'Você pode jogar sem conta, como visitante. Com uma conta, seu progresso, Quartzo, itens e compras ficam guardados e acessíveis em qualquer aparelho.',
          'Podemos mudar, pausar ou encerrar partes do jogo. Se encerrarmos o serviço de vez, avisamos com pelo menos 30 dias de antecedência e reembolsamos assinaturas e passes proporcionalmente ao período não usado.',
        ],
      },
      {
        h: '2. Sua conta',
        p: [
          'Você é responsável por manter sua senha em segurança. Para criar conta é preciso ter pelo menos 13 anos; menores de 18 anos precisam de autorização de um responsável para fazer compras.',
          'Não é permitido usar motores de xadrez ou ajuda externa em partidas on-line, explorar falhas, se passar por outra pessoa, nem usar nomes ofensivos. Contas que fizerem isso podem ser suspensas.',
        ],
      },
      {
        h: '3. Quartzo e itens',
        p: [
          'Quartzo é uma moeda do jogo, usada só para desbloquear itens cosméticos. Ele não tem valor fora do jogo, não pode ser sacado, transferido entre contas nem trocado por dinheiro.',
          'Itens comprados ou desbloqueados são uma licença de uso dentro do jogo, ligada à sua conta. Nenhum item muda a força das peças ou o resultado de uma partida.',
          'Não vendemos caixas-surpresa: você sempre sabe exatamente o que está comprando.',
        ],
      },
      {
        h: '4. Compras e assinatura',
        p: [
          'Os pagamentos são processados pelo Stripe. Não guardamos dados de cartão. Os preços aparecem antes da compra, com os impostos aplicáveis.',
          'A assinatura Tabuleiro Vivo+ é renovada automaticamente ao fim de cada período (mensal ou anual) até você cancelar. Você pode cancelar a qualquer momento na página da sua conta; o acesso continua até o fim do período já pago.',
          'O Passe da Temporada vale até o fim da temporada indicada na loja. A moldura da temporada continua sua depois que a temporada acaba.',
          'Reembolsos seguem a Política de Reembolso.',
        ],
      },
      {
        h: '5. Responsabilidade',
        p: [
          'Fazemos o possível para o jogo funcionar bem, mas ele é oferecido "como está". Não respondemos por perdas indiretas causadas por instabilidade, manutenção ou falhas de terceiros (como provedores de internet ou de pagamento), sem prejuízo dos direitos que a lei garante a você como consumidor.',
        ],
      },
      {
        h: '6. Mudanças e contato',
        p: [
          'Podemos atualizar estes termos. Mudanças importantes são avisadas no site com antecedência. Dúvidas: ' + OWNER.email + '.',
          'Estes termos seguem a lei brasileira. Se você mora fora do Brasil, os direitos de consumidor do seu país continuam valendo.',
        ],
      },
    ],
  },
  privacidade: {
    title: 'Política de Privacidade',
    intro: `Esta política explica quais dados o Tabuleiro Vivo usa e por quê, conforme a Lei Geral de Proteção de Dados (LGPD) e o GDPR. Controlador: ${OWNER.name} (${OWNER.doc}).`,
    sections: [
      {
        h: '1. O que coletamos',
        p: [
          'Visitante: um identificador aleatório guardado no seu navegador, seu progresso, Quartzo e itens.',
          'Conta: nome de usuário, senha (guardada só como hash, nunca em texto) ou login pelo provedor que você escolher, e e-mail quando informado.',
          'Jogo: partidas on-line, rating e histórico de recompensas.',
          'Compras: o que foi comprado, valor, data e status. Os dados de pagamento (cartão, Pix) ficam com o Stripe; recebemos apenas um identificador do cliente e do pagamento.',
          'Técnicos: endereço IP e dados do navegador, por pouco tempo, para segurança e combate a abuso.',
        ],
      },
      {
        h: '2. Para que usamos',
        p: [
          'Para fazer o jogo funcionar e guardar seu progresso (execução do contrato), processar compras e cumprir obrigações fiscais (obrigação legal) e proteger o serviço contra fraude e trapaça (interesse legítimo).',
          'Não vendemos seus dados e não usamos anúncios de terceiros.',
        ],
      },
      {
        h: '3. Com quem compartilhamos',
        p: [
          'Só com quem ajuda a manter o serviço: hospedagem (Render), banco de dados e login (Supabase) e pagamentos (Stripe). Alguns ficam fora do Brasil; nesses casos a transferência segue as salvaguardas da LGPD.',
          'Seu nome de usuário e rating aparecem no ranking e para seus adversários, a menos que você escolha o contrário nas configurações de privacidade da conta.',
        ],
      },
      {
        h: '4. Por quanto tempo',
        p: [
          'Dados de visitante sem uso há 90 dias são apagados. O histórico detalhado de recompensas é mantido por 120 dias. Dados da conta ficam enquanto ela existir. Registros de compras são mantidos pelo prazo exigido pela lei fiscal.',
        ],
      },
      {
        h: '5. Seus direitos',
        p: [
          'Você pode pedir acesso, correção, portabilidade ou exclusão dos seus dados e revogar consentimentos. Algumas ações ficam na página da conta; para o resto, escreva para ' + OWNER.email + '. Respondemos em até 15 dias.',
          'Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD) ou à autoridade do seu país.',
        ],
      },
      {
        h: '6. Armazenamento local',
        p: [
          'Usamos o armazenamento do navegador só para o funcionamento do jogo (identificador, preferências, idioma). Não usamos cookies de rastreamento ou publicidade.',
        ],
      },
    ],
  },
  reembolso: {
    title: 'Política de Reembolso',
    intro: 'Queremos que você compre tranquilo. Estas são as regras para cancelar e pedir o dinheiro de volta.',
    sections: [
      {
        h: '1. Arrependimento em 7 dias',
        p: [
          'Toda compra pode ser cancelada em até 7 dias, com reembolso integral, como prevê o Código de Defesa do Consumidor (art. 49). Vale para assinatura, passe, pacotes e Quartzo.',
          'Se parte do Quartzo comprado já tiver sido gasta, o reembolso continua integral; o Quartzo restante e os itens da compra são removidos da conta.',
        ],
      },
      {
        h: '2. Assinatura',
        p: [
          'Você pode cancelar a renovação a qualquer momento na página da conta. O acesso continua até o fim do período pago e não há cobrança de multa.',
          'Depois dos 7 dias, períodos já iniciados não são reembolsados, salvo falha nossa ou exigência da lei do seu país.',
        ],
      },
      {
        h: '3. Problemas com a compra',
        p: [
          'Se você pagou e não recebeu o item, ou foi cobrado em dobro, escreva para ' + OWNER.email + ' com o e-mail do recibo. Corrigimos a entrega ou devolvemos o valor.',
        ],
      },
      {
        h: '4. Como pedir',
        p: [
          'Escreva para ' + OWNER.email + ' a partir do e-mail usado na compra, ou use o link "Gerenciar assinatura e pagamentos" na sua conta. O estorno volta pelo mesmo meio de pagamento; no cartão, pode levar até duas faturas para aparecer.',
          'Abrir uma contestação direto no banco sem falar com a gente pode suspender a conta até a contestação ser resolvida.',
        ],
      },
    ],
  },
};

const EN: Docs = {
  termos: {
    title: 'Terms of Use',
    intro: `Tabuleiro Vivo is an online chess game run by ${OWNER.name} (${OWNER.doc}). By using the site you agree to these terms.`,
    sections: [
      {
        h: '1. The service',
        p: [
          'You can play without an account, as a guest. With an account, your progress, Quartz, items and purchases are saved and available on any device.',
          'We may change, pause or retire parts of the game. If we shut the service down for good, we will give at least 30 days notice and refund subscriptions and passes in proportion to the unused period.',
        ],
      },
      {
        h: '2. Your account',
        p: [
          'You are responsible for keeping your password safe. You must be at least 13 to create an account; under-18s need a parent or guardian’s permission to make purchases.',
          'Using chess engines or outside help in online games, exploiting bugs, impersonating others or using offensive names is not allowed. Accounts that do so may be suspended.',
        ],
      },
      {
        h: '3. Quartz and items',
        p: [
          'Quartz is an in-game currency used only to unlock cosmetic items. It has no value outside the game and cannot be cashed out, transferred between accounts or exchanged for money.',
          'Purchased or unlocked items are a licence to use them in the game, tied to your account. No item changes piece strength or the result of a game.',
          'We do not sell loot boxes: you always know exactly what you are buying.',
        ],
      },
      {
        h: '4. Purchases and subscription',
        p: [
          'Payments are processed by Stripe. We never store card details. Prices are shown before purchase, including applicable taxes.',
          'The Tabuleiro Vivo+ subscription renews automatically at the end of each period (monthly or yearly) until you cancel. You can cancel at any time from your account page; access continues until the end of the period already paid.',
          'The Season Pass is valid until the end of the season shown in the shop. The season frame stays yours after the season ends.',
          'Refunds follow the Refund Policy.',
        ],
      },
      {
        h: '5. Liability',
        p: [
          'We do our best to keep the game running well, but it is provided "as is". We are not liable for indirect losses caused by downtime, maintenance or third-party failures (such as internet or payment providers), without prejudice to your statutory consumer rights.',
        ],
      },
      {
        h: '6. Changes and contact',
        p: [
          'We may update these terms. Significant changes are announced on the site in advance. Questions: ' + OWNER.email + '.',
          'These terms are governed by Brazilian law. If you live outside Brazil, the consumer rights of your country still apply.',
        ],
      },
    ],
  },
  privacidade: {
    title: 'Privacy Policy',
    intro: `This policy explains what data Tabuleiro Vivo uses and why, under Brazil’s LGPD and the GDPR. Controller: ${OWNER.name} (${OWNER.doc}).`,
    sections: [
      {
        h: '1. What we collect',
        p: [
          'Guests: a random identifier stored in your browser, your progress, Quartz and items.',
          'Accounts: username, password (stored only as a hash, never in plain text) or sign-in through the provider you choose, and email when provided.',
          'Gameplay: online games, rating and reward history.',
          'Purchases: what was bought, amount, date and status. Payment details (card, Pix) stay with Stripe; we only receive a customer and payment identifier.',
          'Technical: IP address and browser data, kept briefly, for security and abuse prevention.',
        ],
      },
      {
        h: '2. Why we use it',
        p: [
          'To run the game and save your progress (performance of contract), to process purchases and meet tax obligations (legal obligation), and to protect the service against fraud and cheating (legitimate interest).',
          'We do not sell your data and we do not use third-party ads.',
        ],
      },
      {
        h: '3. Who we share it with',
        p: [
          'Only with those who help run the service: hosting (Render), database and sign-in (Supabase) and payments (Stripe). Some are located outside Brazil; such transfers follow LGPD and GDPR safeguards.',
          'Your username and rating are shown on the leaderboard and to your opponents, unless you choose otherwise in your account privacy settings.',
        ],
      },
      {
        h: '4. How long we keep it',
        p: [
          'Guest data unused for 90 days is deleted. Detailed reward history is kept for 120 days. Account data is kept while the account exists. Purchase records are kept for the period required by tax law.',
        ],
      },
      {
        h: '5. Your rights',
        p: [
          'You can request access, correction, portability or deletion of your data and withdraw consent. Some actions are on your account page; for anything else, write to ' + OWNER.email + '. We reply within 15 days.',
          'You can also complain to Brazil’s data protection authority (ANPD) or the authority in your country.',
        ],
      },
      {
        h: '6. Local storage',
        p: ['We use browser storage only to make the game work (identifier, preferences, language). We do not use tracking or advertising cookies.'],
      },
    ],
  },
  reembolso: {
    title: 'Refund Policy',
    intro: 'We want you to buy with peace of mind. These are the rules for cancelling and getting your money back.',
    sections: [
      {
        h: '1. 7-day cooling-off period',
        p: [
          'Any purchase can be cancelled within 7 days for a full refund. This covers the subscription, pass, bundles and Quartz.',
          'If part of the Quartz you bought has already been spent, the refund is still full; the remaining Quartz and the items from that purchase are removed from your account.',
        ],
      },
      {
        h: '2. Subscription',
        p: [
          'You can cancel renewal at any time from your account page. Access continues until the end of the paid period, with no cancellation fee.',
          'After 7 days, periods already started are not refunded, unless the fault is ours or your local law requires it.',
        ],
      },
      {
        h: '3. Problems with a purchase',
        p: ['If you paid and did not receive the item, or were charged twice, write to ' + OWNER.email + ' with the email on your receipt. We will fix the delivery or refund you.'],
      },
      {
        h: '4. How to request',
        p: [
          'Write to ' + OWNER.email + ' from the email used for the purchase, or use the "Manage subscription and payments" link on your account. Refunds go back to the original payment method; on cards it can take up to two statements to show.',
          'Opening a chargeback with your bank without contacting us may suspend the account until the dispute is resolved.',
        ],
      },
    ],
  },
};

const ES: Docs = {
  termos: {
    title: 'Términos de Uso',
    intro: `Tabuleiro Vivo es un juego de ajedrez en línea gestionado por ${OWNER.name} (${OWNER.doc}). Al usar el sitio aceptas estos términos.`,
    sections: [
      {
        h: '1. El servicio',
        p: [
          'Puedes jugar sin cuenta, como invitado. Con una cuenta, tu progreso, Cuarzo, objetos y compras se guardan y están disponibles en cualquier dispositivo.',
          'Podemos cambiar, pausar o retirar partes del juego. Si cerramos el servicio definitivamente, avisaremos con al menos 30 días de antelación y reembolsaremos suscripciones y pases en proporción al período no usado.',
        ],
      },
      {
        h: '2. Tu cuenta',
        p: [
          'Eres responsable de mantener tu contraseña segura. Necesitas al menos 13 años para crear una cuenta; los menores de 18 necesitan permiso de un responsable para comprar.',
          'No está permitido usar motores de ajedrez o ayuda externa en partidas en línea, aprovechar fallos, suplantar a otras personas ni usar nombres ofensivos. Las cuentas que lo hagan pueden ser suspendidas.',
        ],
      },
      {
        h: '3. Cuarzo y objetos',
        p: [
          'El Cuarzo es una moneda del juego, usada solo para desbloquear objetos cosméticos. No tiene valor fuera del juego y no se puede retirar, transferir entre cuentas ni cambiar por dinero.',
          'Los objetos comprados o desbloqueados son una licencia de uso dentro del juego, vinculada a tu cuenta. Ningún objeto cambia la fuerza de las piezas ni el resultado de una partida.',
          'No vendemos cajas sorpresa: siempre sabes exactamente lo que compras.',
        ],
      },
      {
        h: '4. Compras y suscripción',
        p: [
          'Los pagos los procesa Stripe. No guardamos datos de tarjetas. Los precios se muestran antes de la compra, con los impuestos aplicables.',
          'La suscripción Tabuleiro Vivo+ se renueva automáticamente al final de cada período (mensual o anual) hasta que la canceles. Puedes cancelar en cualquier momento desde la página de tu cuenta; el acceso sigue hasta el final del período ya pagado.',
          'El Pase de Temporada es válido hasta el final de la temporada indicada en la tienda. El marco de la temporada sigue siendo tuyo después.',
          'Los reembolsos siguen la Política de Reembolso.',
        ],
      },
      {
        h: '5. Responsabilidad',
        p: [
          'Hacemos lo posible para que el juego funcione bien, pero se ofrece "tal cual". No respondemos por pérdidas indirectas causadas por caídas, mantenimiento o fallos de terceros (como proveedores de internet o de pago), sin perjuicio de tus derechos como consumidor.',
        ],
      },
      {
        h: '6. Cambios y contacto',
        p: [
          'Podemos actualizar estos términos. Los cambios importantes se anuncian en el sitio con antelación. Dudas: ' + OWNER.email + '.',
          'Estos términos se rigen por la ley brasileña. Si vives fuera de Brasil, los derechos de consumidor de tu país siguen vigentes.',
        ],
      },
    ],
  },
  privacidade: {
    title: 'Política de Privacidad',
    intro: `Esta política explica qué datos usa Tabuleiro Vivo y por qué, según la LGPD de Brasil y el RGPD. Responsable: ${OWNER.name} (${OWNER.doc}).`,
    sections: [
      {
        h: '1. Qué recogemos',
        p: [
          'Invitados: un identificador aleatorio guardado en tu navegador, tu progreso, Cuarzo y objetos.',
          'Cuentas: nombre de usuario, contraseña (guardada solo como hash, nunca en texto) o inicio de sesión con el proveedor que elijas, y correo cuando lo indiques.',
          'Juego: partidas en línea, rating e historial de recompensas.',
          'Compras: qué se compró, importe, fecha y estado. Los datos de pago (tarjeta, Pix) quedan en Stripe; solo recibimos un identificador de cliente y de pago.',
          'Técnicos: dirección IP y datos del navegador, durante poco tiempo, por seguridad y para evitar abusos.',
        ],
      },
      {
        h: '2. Para qué los usamos',
        p: [
          'Para que el juego funcione y guardar tu progreso (ejecución del contrato), procesar compras y cumplir obligaciones fiscales (obligación legal) y proteger el servicio contra fraude y trampas (interés legítimo).',
          'No vendemos tus datos ni usamos anuncios de terceros.',
        ],
      },
      {
        h: '3. Con quién los compartimos',
        p: [
          'Solo con quienes ayudan a mantener el servicio: alojamiento (Render), base de datos e inicio de sesión (Supabase) y pagos (Stripe). Algunos están fuera de Brasil; esas transferencias siguen las garantías de la LGPD y el RGPD.',
          'Tu nombre de usuario y rating aparecen en el ranking y para tus rivales, salvo que elijas lo contrario en la privacidad de tu cuenta.',
        ],
      },
      {
        h: '4. Cuánto tiempo',
        p: [
          'Los datos de invitados sin uso durante 90 días se borran. El historial detallado de recompensas se guarda 120 días. Los datos de la cuenta se guardan mientras exista. Los registros de compras se guardan el plazo que exige la ley fiscal.',
        ],
      },
      {
        h: '5. Tus derechos',
        p: [
          'Puedes pedir acceso, corrección, portabilidad o eliminación de tus datos y retirar consentimientos. Algunas acciones están en la página de tu cuenta; para lo demás, escribe a ' + OWNER.email + '. Respondemos en un máximo de 15 días.',
          'También puedes reclamar ante la autoridad de protección de datos de Brasil (ANPD) o la de tu país.',
        ],
      },
      {
        h: '6. Almacenamiento local',
        p: ['Usamos el almacenamiento del navegador solo para que el juego funcione (identificador, preferencias, idioma). No usamos cookies de seguimiento ni de publicidad.'],
      },
    ],
  },
  reembolso: {
    title: 'Política de Reembolso',
    intro: 'Queremos que compres con tranquilidad. Estas son las reglas para cancelar y recuperar tu dinero.',
    sections: [
      {
        h: '1. Desistimiento en 7 días',
        p: [
          'Toda compra puede cancelarse en un plazo de 7 días con reembolso completo. Vale para la suscripción, el pase, los paquetes y el Cuarzo.',
          'Si parte del Cuarzo comprado ya se gastó, el reembolso sigue siendo completo; el Cuarzo restante y los objetos de esa compra se retiran de la cuenta.',
        ],
      },
      {
        h: '2. Suscripción',
        p: [
          'Puedes cancelar la renovación en cualquier momento desde la página de tu cuenta. El acceso sigue hasta el final del período pagado, sin penalización.',
          'Pasados los 7 días, los períodos ya iniciados no se reembolsan, salvo fallo nuestro o si la ley de tu país lo exige.',
        ],
      },
      {
        h: '3. Problemas con una compra',
        p: ['Si pagaste y no recibiste el objeto, o se te cobró dos veces, escribe a ' + OWNER.email + ' con el correo del recibo. Corregimos la entrega o te devolvemos el dinero.'],
      },
      {
        h: '4. Cómo pedirlo',
        p: [
          'Escribe a ' + OWNER.email + ' desde el correo usado en la compra, o usa el enlace "Gestionar suscripción y pagos" en tu cuenta. El reembolso vuelve por el mismo medio de pago; en tarjeta puede tardar hasta dos extractos en aparecer.',
          'Abrir una disputa directamente con el banco sin hablar con nosotros puede suspender la cuenta hasta que se resuelva.',
        ],
      },
    ],
  },
};

const DOCS: Record<Lang, Docs> = { pt: PT, en: EN, es: ES };

const NAV: Record<Lang, { updated: string; draft: string; links: Record<LegalPage, string> }> = {
  pt: { updated: 'Atualizado em', draft: 'Rascunho: este texto ainda não foi revisado por um advogado.', links: { termos: 'Termos de Uso', privacidade: 'Privacidade', reembolso: 'Reembolso' } },
  en: { updated: 'Last updated', draft: 'Draft: this text has not yet been reviewed by a lawyer.', links: { termos: 'Terms of Use', privacidade: 'Privacy', reembolso: 'Refunds' } },
  es: { updated: 'Actualizado el', draft: 'Borrador: este texto aún no ha sido revisado por un abogado.', links: { termos: 'Términos de Uso', privacidade: 'Privacidad', reembolso: 'Reembolsos' } },
};

const PAGES: LegalPage[] = ['termos', 'privacidade', 'reembolso'];

/** Links para as três páginas, usados no rodapé da Home e nas configurações. */
export function LegalLinks() {
  const nav = NAV[getLang()];
  return (
    <nav className="legal-links" aria-label={nav.links.termos}>
      {PAGES.map((p) => (
        <a key={p} href={hrefFor('/' + p)}>
          {nav.links[p]}
        </a>
      ))}
    </nav>
  );
}

export function Legal({ page }: { page: string }) {
  const lang = getLang();
  const id = (PAGES as string[]).includes(page) ? (page as LegalPage) : 'termos';
  const doc = DOCS[lang][id];
  const nav = NAV[lang];
  const ownerMissing = OWNER.name.startsWith('[');
  return (
    <article className="legal">
      <nav className="legal-tabs">
        {PAGES.map((p) => (
          <a key={p} href={hrefFor('/' + p)} className={p === id ? 'on' : ''} aria-current={p === id ? 'page' : undefined}>
            {nav.links[p]}
          </a>
        ))}
      </nav>
      <h1>{doc.title}</h1>
      <p className="muted small">
        {nav.updated} {new Date(UPDATED + 'T12:00:00Z').toLocaleDateString(lang === 'pt' ? 'pt-BR' : lang)}
      </p>
      {ownerMissing && <p className="notice info">{nav.draft}</p>}
      <p className="lead">{doc.intro}</p>
      {doc.sections.map((s) => (
        <section key={s.h}>
          <h2>{s.h}</h2>
          {s.p.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </section>
      ))}
    </article>
  );
}
