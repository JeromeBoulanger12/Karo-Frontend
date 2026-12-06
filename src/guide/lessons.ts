// The budgeting guide: short lessons that explain the basics with Karo's own examples. Public pages (/guide), linked
// from the landing and the app. The amounts follow Karo's real calculations (a bill's share per paycheck, a goal's
// share, the split of a joint account's bills by income), so what a reader sees here is what Karo will do.

export interface GuideSection {
  heading: string
  paragraphs: string[]
}

// A worked example, shown as a small card: lines of label and amount, then what to remember from it
export interface GuideExample {
  title: string
  lines: { label: string; value: string; emphasis?: boolean }[]
  note: string
}

export interface GuideLessonContent {
  title: string
  summary: string
  sections: GuideSection[]
  example: GuideExample
  takeaways: string[]
  // How to do it in Karo, step by step
  inKaro: string[]
}

export interface GuideLesson {
  slug: string
  icon: string
  minutes: number
  // An animated video exists in public/videos/guide/<slug>-<lang>.mp4 (+ .jpg poster), made in karo-videos (src/guide)
  video: boolean
  content: Record<'fr' | 'en', GuideLessonContent>
}

export const GUIDE_LESSONS: GuideLesson[] = [
  {
    slug: 'enveloppes',
    icon: 'mdi-email-multiple-outline',
    minutes: 3,
    video: true,
    content: {
      fr: {
        title: 'Le budget par enveloppes',
        summary: 'Pas besoin de noter chaque dépense : on donne une mission à chaque dollar dès que la paie arrive.',
        sections: [
          {
            heading: 'L’idée',
            paragraphs: [
              'Avant les cartes de crédit, beaucoup de gens séparaient leur paie dans des enveloppes de papier : une pour le loyer, une pour l’épicerie, une pour les vacances. Quand une enveloppe était vide, on savait qu’il fallait arrêter.',
              'Karo fait la même chose, sans papier. Ton argent reste dans ton compte de banque; Karo le divise en enveloppes virtuelles. Chaque dollar a une mission.'
            ]
          },
          {
            heading: 'Pourquoi c’est plus simple que noter tes dépenses',
            paragraphs: [
              'La plupart des applications te demandent d’entrer chaque achat. Après deux semaines, on abandonne.',
              'Avec les enveloppes, tu décides une fois quoi faire de ta paie. Ensuite, tu ajustes seulement le solde de ton compte de temps en temps. Ce qui reste en dehors des enveloppes, c’est ce que tu peux dépenser librement, sans culpabilité.'
            ]
          }
        ],
        example: {
          title: 'Une paie de 2 000 $, dans ses enveloppes',
          lines: [
            { label: 'Loyer', value: '750 $' },
            { label: 'Épicerie', value: '300 $' },
            { label: 'Hydro (part de la facture)', value: '56 $' },
            { label: 'Téléphone', value: '35 $' },
            { label: 'Voyage (objectif)', value: '70 $' },
            { label: 'Coussin pour les imprévus', value: '100 $' },
            { label: 'Libre à dépenser', value: '689 $', emphasis: true }
          ],
          note: 'Les 689 $ libres, tu peux les dépenser sans compter : tout ce qui est important est déjà mis de côté.'
        },
        takeaways: [
          'Une enveloppe = une mission pour ton argent.',
          'Tu décides une fois par paie, pas à chaque achat.',
          'Ce qui n’est dans aucune enveloppe est libre.'
        ],
        inKaro: [
          'Ajoute ton compte chèques et son solde actuel.',
          'Crée une enveloppe pour chaque dépense importante : loyer, épicerie, factures, objectifs.',
          'Relie tes enveloppes à ta paie : Karo les remplit à chaque paie.'
        ]
      },
      en: {
        title: 'Envelope budgeting',
        summary: 'No need to write down every expense: give each dollar a job as soon as your paycheck arrives.',
        sections: [
          {
            heading: 'The idea',
            paragraphs: [
              'Before credit cards, many people split their pay into paper envelopes: one for rent, one for groceries, one for vacation. When an envelope was empty, they knew to stop.',
              'Karo does the same thing, without paper. Your money stays in your bank account; Karo splits it into virtual envelopes. Every dollar has a job.'
            ]
          },
          {
            heading: 'Why it is simpler than tracking expenses',
            paragraphs: [
              'Most apps ask you to enter every purchase. After two weeks, people give up.',
              'With envelopes, you decide once what to do with your paycheck. Then you only update your account balance from time to time. What is left outside the envelopes is what you can spend freely, guilt free.'
            ]
          }
        ],
        example: {
          title: 'A $2,000 paycheck, in its envelopes',
          lines: [
            { label: 'Rent', value: '$750' },
            { label: 'Groceries', value: '$300' },
            { label: 'Hydro (share of the bill)', value: '$56' },
            { label: 'Phone', value: '$35' },
            { label: 'Trip (goal)', value: '$70' },
            { label: 'Cushion for surprises', value: '$100' },
            { label: 'Free to spend', value: '$689', emphasis: true }
          ],
          note: 'You can spend the free $689 without counting: everything important is already set aside.'
        },
        takeaways: [
          'An envelope = a job for your money.',
          'You decide once per paycheck, not at every purchase.',
          'What is in no envelope is free.'
        ],
        inKaro: [
          'Add your chequing account and its current balance.',
          'Create an envelope for each important expense: rent, groceries, bills, goals.',
          'Link your envelopes to your paycheck: Karo fills them on every payday.'
        ]
      }
    }
  },
  {
    slug: 'paie',
    icon: 'mdi-cash-multiple',
    minutes: 3,
    video: true,
    content: {
      fr: {
        title: 'Ta paie et sa fréquence',
        summary: 'Une paie aux deux semaines n’est pas une paie « deux fois par mois ». Cette différence change tout ton budget.',
        sections: [
          {
            heading: 'Le piège des deux semaines',
            paragraphs: [
              'Avec une paie aux deux semaines, tu reçois 26 paies par année, pas 24. Deux mois par année, tu reçois trois paies.',
              'Si tu fais ton budget comme si tu avais deux paies par mois, tu oublies deux paies par année… ou pire, tu prévois mal le mois où une facture tombe juste avant la paie.'
            ]
          },
          {
            heading: 'Les fréquences les plus courantes',
            paragraphs: [
              'À la semaine : 52 paies par année. Aux deux semaines : 26. Deux fois par mois (le 15 et le dernier jour) : 24. Au mois : 12.',
              'Karo connaît la date de ta prochaine paie et le nombre de paies avant chaque facture. C’est ce qui lui permet de calculer combien mettre de côté à chaque paie, au lieu d’un montant « par mois » approximatif.'
            ]
          }
        ],
        example: {
          title: 'Une paie de 2 000 $ aux deux semaines',
          lines: [
            { label: 'Paies par année', value: '26' },
            { label: 'Revenu par année', value: '52 000 $' },
            { label: 'Si on comptait 2 paies par mois', value: '48 000 $' },
            { label: 'Différence oubliée', value: '4 000 $', emphasis: true }
          ],
          note: 'Les deux « troisièmes paies » de l’année sont un beau cadeau : profites-en pour ton coussin ou un objectif.'
        },
        takeaways: [
          'Compte tes paies par année, pas par mois.',
          'Aux deux semaines = 26 paies, deux mois en ont trois.',
          'Prévois tes factures selon les paies qui tombent avant l’échéance.'
        ],
        inKaro: [
          'Ajoute ton emploi avec sa fréquence et la date de ta dernière paie.',
          'Choisis le compte où la paie est déposée.',
          'Avec un forfait payant, indique le montant fixe : Karo dépose la paie et remplit les enveloppes tout seul.'
        ]
      },
      en: {
        title: 'Your paycheck and how often it comes',
        summary: 'A paycheck every two weeks is not a paycheck “twice a month”. That difference changes your whole budget.',
        sections: [
          {
            heading: 'The two-week trap',
            paragraphs: [
              'Paid every two weeks, you get 26 paychecks a year, not 24. Two months a year, you get three paychecks.',
              'If you budget as if you had two paychecks a month, you forget two paychecks a year… or worse, you misjudge the month when a bill falls just before payday.'
            ]
          },
          {
            heading: 'The most common frequencies',
            paragraphs: [
              'Weekly: 52 paychecks a year. Every two weeks: 26. Twice a month (the 15th and the last day): 24. Monthly: 12.',
              'Karo knows when your next payday is and how many paychecks come before each bill. That is how it works out what to set aside on each paycheck, instead of a rough “per month” amount.'
            ]
          }
        ],
        example: {
          title: 'A $2,000 paycheck every two weeks',
          lines: [
            { label: 'Paychecks a year', value: '26' },
            { label: 'Income a year', value: '$52,000' },
            { label: 'Counting 2 paychecks a month', value: '$48,000' },
            { label: 'Forgotten difference', value: '$4,000', emphasis: true }
          ],
          note: 'The two “third paychecks” of the year are a nice gift: use them for your cushion or a goal.'
        },
        takeaways: [
          'Count your paychecks per year, not per month.',
          'Every two weeks = 26 paychecks; two months have three.',
          'Plan your bills by the paychecks that arrive before they are due.'
        ],
        inKaro: [
          'Add your job with its frequency and the date of your last paycheck.',
          'Choose the account the paycheck is deposited into.',
          'On a paid plan, enter the fixed amount: Karo deposits the paycheck and fills the envelopes on its own.'
        ]
      }
    }
  },
  {
    slug: 'factures',
    icon: 'mdi-file-document-outline',
    minutes: 4,
    video: true,
    content: {
      fr: {
        title: 'Les factures sans stress',
        summary: 'Une facture ne doit jamais te surprendre : on met de côté un petit montant à chaque paie, avant qu’elle arrive.',
        sections: [
          {
            heading: 'Mettre de côté un peu à la fois',
            paragraphs: [
              'Une facture de 120 $ par mois, c’est 1 440 $ par année. Avec 26 paies, il faut mettre de côté 55,38 $ à chaque paie. Ainsi, l’argent est là quand la facture arrive, même le mois où elle tombe juste avant la paie.',
              'Ça marche encore mieux pour les grosses factures annuelles, comme les assurances ou l’immatriculation : on les prépare toute l’année au lieu de les subir d’un coup.'
            ]
          },
          {
            heading: 'Ce que Karo calcule pour toi',
            paragraphs: [
              'À chaque paie, Karo regarde ce qui manque encore dans l’enveloppe de la facture et le nombre de paies restantes avant l’échéance, puis met la bonne part de côté.',
              'Si tu as payé la facture d’avance, Karo passe tout de suite à la suivante. Et tu peux même laisser Karo marquer la facture payée à l’échéance, depuis son enveloppe.'
            ]
          }
        ],
        example: {
          title: 'Ce que Karo met de côté, paie aux deux semaines',
          lines: [
            { label: 'Hydro : 120 $ par mois', value: '55,38 $ par paie' },
            { label: 'Téléphone : 70 $ par mois', value: '32,31 $ par paie' },
            { label: 'Assurance auto : 900 $ par année', value: '34,62 $ par paie' },
            { label: 'Total par paie', value: '122,31 $', emphasis: true }
          ],
          note: 'Pour l’assurance, pas de mauvaise surprise de 900 $ : à l’échéance, l’enveloppe est déjà pleine.'
        },
        takeaways: [
          'Divise chaque facture par les paies qui tombent avant elle.',
          'Les grosses factures annuelles se préparent toute l’année.',
          'Une facture payée d’avance ? On passe à la suivante.'
        ],
        inKaro: [
          'Crée une enveloppe « Facture » avec son montant et son échéance (chaque mois, aux deux semaines ou à des dates précises).',
          'Comme source de la paie, choisis « Karo calcule la part de la facture ».',
          'Quand tu paies, clique sur « Payé » : l’enveloppe repart pour la prochaine échéance.'
        ]
      },
      en: {
        title: 'Bills without stress',
        summary: 'A bill should never surprise you: set aside a small amount on each paycheck, before it arrives.',
        sections: [
          {
            heading: 'Set aside a little at a time',
            paragraphs: [
              'A $120 bill every month is $1,440 a year. With 26 paychecks, you need to set aside $55.38 on each one. The money is there when the bill arrives, even in the month it falls just before payday.',
              'It works even better for big yearly bills, like insurance or car registration: you prepare for them all year instead of taking the hit all at once.'
            ]
          },
          {
            heading: 'What Karo works out for you',
            paragraphs: [
              'On each payday, Karo looks at what the bill’s envelope still lacks and how many paychecks are left before the due date, then sets aside the right share.',
              'If you paid the bill early, Karo moves on to the next one right away. You can even let Karo mark the bill paid on its due date, from its envelope.'
            ]
          }
        ],
        example: {
          title: 'What Karo sets aside, paid every two weeks',
          lines: [
            { label: 'Hydro: $120 a month', value: '$55.38 per paycheck' },
            { label: 'Phone: $70 a month', value: '$32.31 per paycheck' },
            { label: 'Car insurance: $900 a year', value: '$34.62 per paycheck' },
            { label: 'Total per paycheck', value: '$122.31', emphasis: true }
          ],
          note: 'No nasty $900 surprise for the insurance: on the due date, the envelope is already full.'
        },
        takeaways: [
          'Split each bill over the paychecks that come before it.',
          'Big yearly bills are prepared all year long.',
          'Bill paid early? On to the next one.'
        ],
        inKaro: [
          'Create a “Bill” envelope with its amount and due date (monthly, every two weeks or on set dates).',
          'As the paycheck source, choose “Karo works out the bill’s share”.',
          'When you pay, click “Paid”: the envelope starts over for the next due date.'
        ]
      }
    }
  },
  {
    slug: 'objectifs',
    icon: 'mdi-flag-checkered',
    minutes: 3,
    video: true,
    content: {
      fr: {
        title: 'Atteindre un objectif',
        summary: 'Un voyage, une auto, une mise de fonds : un grand montant devient un petit montant à chaque paie.',
        sections: [
          {
            heading: 'Un montant, une date',
            paragraphs: [
              'Un objectif clair a deux choses : combien, et pour quand. « Je veux 1 500 $ pour un voyage dans 10 mois » est un objectif. « J’aimerais épargner » n’en est pas un.',
              'Avec une paie aux deux semaines, 10 mois, c’est environ 21 paies. 1 500 $ ÷ 21 = environ 71 $ par paie. Un montant qui fait beaucoup moins peur.'
            ]
          },
          {
            heading: 'Karo recalcule à chaque paie',
            paragraphs: [
              'Tu as reçu un cadeau de 300 $ et tu l’as mis dans l’enveloppe ? Karo recalcule : il manque 1 200 $, donc environ 57 $ par paie.',
              'Une paie difficile ? Les paies suivantes prennent un peu plus pour arriver quand même à la date choisie.'
            ]
          }
        ],
        example: {
          title: 'Voyage de 1 500 $ dans 10 mois, paie aux deux semaines',
          lines: [
            { label: 'Paies d’ici la date', value: 'environ 21' },
            { label: 'Au départ', value: '≈ 71 $ par paie' },
            { label: 'Après un cadeau de 300 $', value: '≈ 57 $ par paie' },
            { label: 'À la date choisie', value: '1 500 $', emphasis: true }
          ],
          note: 'Chaque paie rapproche du but, et tu vois la barre de progression avancer.'
        },
        takeaways: [
          'Un objectif = un montant + une date.',
          'Divise le montant par le nombre de paies d’ici là.',
          'Tout argent ajouté réduit les prochaines parts.'
        ],
        inKaro: [
          'Crée une enveloppe « Objectif d’épargne » avec le montant et la date.',
          'Comme source de la paie, choisis « Karo calcule la part de l’objectif ».',
          'Suis la progression sur la carte de l’enveloppe.'
        ]
      },
      en: {
        title: 'Reaching a goal',
        summary: 'A trip, a car, a down payment: a big amount becomes a small amount on each paycheck.',
        sections: [
          {
            heading: 'An amount, a date',
            paragraphs: [
              'A clear goal has two things: how much, and by when. “I want $1,500 for a trip in 10 months” is a goal. “I would like to save” is not.',
              'Paid every two weeks, 10 months is about 21 paychecks. $1,500 ÷ 21 = about $71 per paycheck. An amount that is much less scary.'
            ]
          },
          {
            heading: 'Karo works it out again on every payday',
            paragraphs: [
              'You got a $300 gift and put it in the envelope? Karo works it out again: $1,200 is missing, so about $57 per paycheck.',
              'A tough paycheck? The next ones take a little more so you still get there by the date you chose.'
            ]
          }
        ],
        example: {
          title: '$1,500 trip in 10 months, paid every two weeks',
          lines: [
            { label: 'Paychecks until the date', value: 'about 21' },
            { label: 'At the start', value: '≈ $71 per paycheck' },
            { label: 'After a $300 gift', value: '≈ $57 per paycheck' },
            { label: 'On the chosen date', value: '$1,500', emphasis: true }
          ],
          note: 'Each paycheck brings you closer, and you watch the progress bar move.'
        },
        takeaways: [
          'A goal = an amount + a date.',
          'Split the amount over the paychecks until then.',
          'Any money you add lowers the next shares.'
        ],
        inKaro: [
          'Create a “Savings goal” envelope with the amount and the date.',
          'As the paycheck source, choose “Karo works out the goal’s share”.',
          'Follow the progress on the envelope’s card.'
        ]
      }
    }
  },
  {
    slug: 'imprevus',
    icon: 'mdi-umbrella-outline',
    minutes: 3,
    video: true,
    content: {
      fr: {
        title: 'Les imprévus et le surplus',
        summary: 'Un pneu crevé ne devrait pas briser ton budget. Le coussin absorbe le choc, et le surplus te dit ce qui est vraiment libre.',
        sections: [
          {
            heading: 'Le coussin',
            paragraphs: [
              'Un coussin, c’est une enveloppe pour ce qu’on ne peut pas prévoir : une réparation, une visite chez le vétérinaire, une dent cassée.',
              'Commence petit : 1 000 $. Ensuite, vise un mois de dépenses, puis trois. Quand un imprévu arrive, tu le paies avec le coussin, sans toucher au loyer ni à l’épicerie, et tu le remplis à nouveau doucement.'
            ]
          },
          {
            heading: 'Le surplus : ton vrai « libre »',
            paragraphs: [
              'Le surplus, c’est le solde de ton compte moins tout ce qui est dans tes enveloppes. C’est l’argent qui n’a encore aucune mission.',
              'Un surplus positif ? Tu peux le dépenser, le mettre dans un objectif ou dans le coussin. Un surplus négatif veut dire que tes enveloppes promettent plus d’argent que ton compte en a : c’est le signal d’ajuster avant d’avoir une mauvaise surprise.'
            ]
          }
        ],
        example: {
          title: 'Ton compte chèques aujourd’hui',
          lines: [
            { label: 'Solde du compte', value: '3 200 $' },
            { label: 'Total des enveloppes', value: '2 900 $' },
            { label: 'Surplus (libre)', value: '300 $', emphasis: true },
            { label: 'Imprévu : réparation de 450 $', value: 'payée par le coussin' }
          ],
          note: 'Le surplus ne bouge pas quand tu paies un imprévu avec le coussin : ton budget tient.'
        },
        takeaways: [
          'Un coussin pour l’imprévisible, rempli un peu à chaque paie.',
          'Surplus = solde du compte − enveloppes.',
          'Surplus négatif = ajuster tes enveloppes.'
        ],
        inKaro: [
          'Crée une enveloppe « Coussin » et relie-la à ta paie avec un petit montant fixe.',
          'Ajuste le solde de ton compte de temps en temps : Karo affiche le surplus de chaque compte.',
          'Pour un imprévu, fais un retrait de l’enveloppe Coussin.'
        ]
      },
      en: {
        title: 'Surprises and surplus',
        summary: 'A flat tire should not break your budget. The cushion absorbs the shock, and the surplus tells you what is really free.',
        sections: [
          {
            heading: 'The cushion',
            paragraphs: [
              'A cushion is an envelope for what you cannot plan: a repair, a vet visit, a broken tooth.',
              'Start small: $1,000. Then aim for one month of expenses, then three. When a surprise comes, you pay it from the cushion, without touching rent or groceries, and you slowly fill it again.'
            ]
          },
          {
            heading: 'The surplus: your real “free” money',
            paragraphs: [
              'The surplus is your account balance minus everything in your envelopes. It is money that has no job yet.',
              'A positive surplus? You can spend it, or put it in a goal or the cushion. A negative surplus means your envelopes promise more money than your account has: it is the signal to adjust before a bad surprise.'
            ]
          }
        ],
        example: {
          title: 'Your chequing account today',
          lines: [
            { label: 'Account balance', value: '$3,200' },
            { label: 'Total in envelopes', value: '$2,900' },
            { label: 'Surplus (free)', value: '$300', emphasis: true },
            { label: 'Surprise: $450 repair', value: 'paid from the cushion' }
          ],
          note: 'The surplus does not move when you pay a surprise from the cushion: your budget holds.'
        },
        takeaways: [
          'A cushion for the unpredictable, filled a little on each paycheck.',
          'Surplus = account balance − envelopes.',
          'Negative surplus = adjust your envelopes.'
        ],
        inKaro: [
          'Create a “Cushion” envelope and link it to your paycheck with a small fixed amount.',
          'Update your account balance from time to time: Karo shows each account’s surplus.',
          'For a surprise, withdraw from the Cushion envelope.'
        ]
      }
    }
  },
  {
    slug: 'dettes',
    icon: 'mdi-credit-card-outline',
    minutes: 4,
    video: true,
    content: {
      fr: {
        title: 'Rembourser une carte de crédit',
        summary: 'Le paiement minimum coûte cher. Un montant fixe, mis de côté à chaque paie, change tout.',
        sections: [
          {
            heading: 'Le piège du minimum',
            paragraphs: [
              'Une carte de crédit à 20,99 % d’intérêt, c’est environ 1,75 % par mois. Sur un solde de 2 400 $, c’est déjà 42 $ d’intérêts le premier mois.',
              'En payant seulement environ 72 $ par mois, il faut plus de quatre ans pour rembourser, et on paie plus de 1 200 $ d’intérêts. En payant 200 $ par mois, c’est réglé en 14 mois, pour environ 320 $ d’intérêts.'
            ]
          },
          {
            heading: 'Une enveloppe pour la dette',
            paragraphs: [
              'Traite le remboursement comme une facture : une enveloppe reçoit un montant fixe à chaque paie, puis tu paies la carte depuis cette enveloppe.',
              'Et pendant que tu rembourses, garde les nouvelles dépenses à la carte dans tes enveloppes habituelles : sinon, la dette remonte d’un côté pendant que tu la rembourses de l’autre.'
            ]
          }
        ],
        example: {
          title: 'Carte de 2 400 $ à 20,99 %',
          lines: [
            { label: 'Environ 72 $ par mois', value: '≈ 4 ans · 1 230 $ d’intérêts' },
            { label: '200 $ par mois', value: '≈ 14 mois · 320 $ d’intérêts' },
            { label: 'Économie', value: '≈ 910 $', emphasis: true }
          ],
          note: 'Avec une paie aux deux semaines, 200 $ par mois, c’est environ 92 $ par paie dans l’enveloppe de la dette.'
        },
        takeaways: [
          'Le minimum rembourse surtout des intérêts.',
          'Un montant fixe à chaque paie raccourcit la dette de plusieurs années.',
          'Pas de nouvelles dépenses à la carte en dehors des enveloppes.'
        ],
        inKaro: [
          'Ajoute ta carte de crédit avec son solde, son taux et sa limite.',
          'Crée une enveloppe « Dette » qui rembourse cette carte, avec un montant fixe à chaque paie.',
          'Dans l’enveloppe, clique sur « Payer la dette » : l’enveloppe, le compte chèques et la carte sont mis à jour ensemble.'
        ]
      },
      en: {
        title: 'Paying off a credit card',
        summary: 'The minimum payment is expensive. A fixed amount, set aside on each paycheck, changes everything.',
        sections: [
          {
            heading: 'The minimum trap',
            paragraphs: [
              'A credit card at 20.99% interest is about 1.75% a month. On a $2,400 balance, that is already $42 of interest the first month.',
              'Paying only about $72 a month, it takes more than four years to pay off, and you pay more than $1,200 in interest. Paying $200 a month, it is done in 14 months, for about $320 in interest.'
            ]
          },
          {
            heading: 'An envelope for the debt',
            paragraphs: [
              'Treat the payment like a bill: an envelope gets a fixed amount on each paycheck, then you pay the card from that envelope.',
              'And while you pay it off, keep new card purchases inside your usual envelopes: otherwise the debt grows on one side while you pay it down on the other.'
            ]
          }
        ],
        example: {
          title: '$2,400 card at 20.99%',
          lines: [
            { label: 'About $72 a month', value: '≈ 4 years · $1,230 interest' },
            { label: '$200 a month', value: '≈ 14 months · $320 interest' },
            { label: 'Saved', value: '≈ $910', emphasis: true }
          ],
          note: 'Paid every two weeks, $200 a month is about $92 per paycheck into the debt envelope.'
        },
        takeaways: [
          'The minimum mostly pays interest.',
          'A fixed amount on each paycheck cuts years off the debt.',
          'No new card purchases outside the envelopes.'
        ],
        inKaro: [
          'Add your credit card with its balance, rate and limit.',
          'Create a “Debt” envelope that pays this card, with a fixed amount on each paycheck.',
          'In the envelope, click “Pay the debt”: the envelope, the chequing account and the card are updated together.'
        ]
      }
    }
  },
  {
    slug: 'couple',
    icon: 'mdi-account-heart-outline',
    minutes: 4,
    video: true,
    content: {
      fr: {
        title: 'Le budget en couple',
        summary: 'Un compte conjoint, deux paies, et un partage juste des factures, même quand les revenus sont différents.',
        sections: [
          {
            heading: 'Moitié-moitié n’est pas toujours juste',
            paragraphs: [
              'Si l’un gagne 50 000 $ et l’autre 120 000 $, payer chacun la moitié des factures pèse beaucoup plus lourd sur le premier. Sur 2 400 $ de factures par mois, la moitié représente presque 29 % de son revenu, contre 12 % pour l’autre.',
              'Le partage selon le revenu règle ça : chacun paie la même part de ce qu’il gagne. Ici, 29,4 % et 70,6 % des factures.'
            ]
          },
          {
            heading: 'Comment ça marche avec un compte conjoint',
            paragraphs: [
              'Les deux paies entrent dans le compte conjoint, et les deux personnes voient et gèrent les mêmes enveloppes. Chacun garde sa propre paie dans Karo.',
              'À chaque paie, Karo met de côté exactement la part de chacun pour chaque facture. Si l’un saute une paie, l’autre ne paie pas plus : la facture attend sa part.'
            ]
          }
        ],
        example: {
          title: '2 400 $ de factures communes par mois',
          lines: [
            { label: 'Revenus : 50 000 $ et 120 000 $', value: '29,4 % / 70,6 %' },
            { label: 'Part de la personne à 50 000 $', value: '706 $ par mois' },
            { label: 'Part de la personne à 120 000 $', value: '1 694 $ par mois' },
            { label: 'Chacun paie', value: '≈ 17 % de son revenu', emphasis: true }
          ],
          note: 'Vous pouvez aussi choisir moitié-moitié ou des parts personnalisées : c’est votre décision.'
        },
        takeaways: [
          'Selon le revenu, chacun fait le même effort.',
          'Chacun garde sa paie, les enveloppes sont communes.',
          'Karo met de côté la part exacte de chacun.'
        ],
        inKaro: [
          'Avec le forfait Foyer, invite ton ou ta partenaire dans ton foyer.',
          'Modifie ton compte chèques et coche « Compte conjoint ».',
          'Chacun ajoute son emploi déposé dans ce compte, puis ouvrez « Partage des factures » et appliquez le partage choisi.'
        ]
      },
      en: {
        title: 'Budgeting as a couple',
        summary: 'A joint account, two paychecks, and a fair split of the bills, even when incomes are different.',
        sections: [
          {
            heading: 'Half and half is not always fair',
            paragraphs: [
              'If one earns $50,000 and the other $120,000, paying half the bills each weighs much more on the first. On $2,400 of bills a month, half is almost 29% of their income, against 12% for the other.',
              'Splitting by income fixes that: each pays the same share of what they earn. Here, 29.4% and 70.6% of the bills.'
            ]
          },
          {
            heading: 'How it works with a joint account',
            paragraphs: [
              'Both paychecks go into the joint account, and both people see and manage the same envelopes. Each one keeps their own paycheck in Karo.',
              'On every payday, Karo sets aside exactly each person’s share of each bill. If one skips a paycheck, the other does not pay more: the bill waits for its share.'
            ]
          }
        ],
        example: {
          title: '$2,400 of shared bills a month',
          lines: [
            { label: 'Incomes: $50,000 and $120,000', value: '29.4% / 70.6%' },
            { label: 'Share of the $50,000 person', value: '$706 a month' },
            { label: 'Share of the $120,000 person', value: '$1,694 a month' },
            { label: 'Each pays', value: '≈ 17% of their income', emphasis: true }
          ],
          note: 'You can also choose half and half or custom shares: it is your decision.'
        },
        takeaways: [
          'By income, each makes the same effort.',
          'Each keeps their paycheck, the envelopes are shared.',
          'Karo sets aside each person’s exact share.'
        ],
        inKaro: [
          'On the Household plan, invite your partner to your household.',
          'Edit your chequing account and tick “Joint account”.',
          'Each adds their job deposited into that account, then open “Bill sharing” and apply the split you chose.'
        ]
      }
    }
  }
]

export const findLesson = (slug: string) => GUIDE_LESSONS.find(lesson => lesson.slug === slug)
