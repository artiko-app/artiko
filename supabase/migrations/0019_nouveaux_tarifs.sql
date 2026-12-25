-- Nouvelle grille (TTC, par entreprise) : 19 / 39 / 69 € pour les trois premiers paliers.
-- L'annuel reste égal à 10 mois (environ -16 %). Les paliers supérieurs suivent la même progression.
update public.plans set prix_mensuel_cents = v.m, prix_annuel_cents = v.a
from (values ('palier_1', 1900, 19000), ('palier_2', 3900, 39000), ('palier_3', 6900, 69000),
             ('palier_4', 10900, 109000), ('palier_5', 19900, 199000), ('palier_6', 34900, 349000)) as v(code, m, a)
where public.plans.code = v.code;
