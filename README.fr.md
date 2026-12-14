# JRO Room Card

[![Version](https://img.shields.io/github/v/release/julienRobertJob/jro-room-card?style=for-the-badge)](https://github.com/julienRobertJob/jro-room-card/releases)
[![Licence : MIT](https://img.shields.io/badge/Licence-MIT-lightgrey.svg?style=for-the-badge)](LICENSE)
[![Validation](https://img.shields.io/github/actions/workflow/status/julienRobertJob/jro-room-card/validate.yml?style=for-the-badge&label=checks)](https://github.com/julienRobertJob/jro-room-card/actions/workflows/validate.yml)

Une carte Lovelace compacte pour Home Assistant qui résume une pièce : température, humidité, consigne du chauffage et courbe sur 24 heures. L'icône, son halo et la courbe changent de couleur avec la température, et le halo montre ce que fait le radiateur.

Aucune dépendance : pas besoin de Mushroom, de mini-graph-card ni de card_mod.

[English](README.md)

[![Ouvrir ce dépôt dans le Marketplace de Home Assistant.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=julienRobertJob&repository=jro-room-card&category=plugin)
[![Ouvrir ce dépôt dans HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=julienRobertJob&repository=jro-room-card&category=plugin)

![La carte en disposition par défaut, thème sombre](docs/images/default.png)

## Fonctionnalités

- **Température** avec une échelle de couleurs que tu définis (`color_thresholds`), appliquée à l'icône, à son halo et à la courbe.
- **Badge d'humidité** qui passe au rouge au-dessus d'un seuil réglable.
- **Badge de consigne** lu depuis une entité `climate`.
- **État du radiateur d'un coup d'œil** : une bande colorée en bas de la carte pendant la chauffe. L'icône et son halo restent identiques au repos et en chauffe, sans halo quand il est éteint.
- **Courbe d'historique** sur 1 à 168 heures, tirée de l'enregistreur de Home Assistant et colorée selon tes seuils.
- **Mode compact** : une seule ligne de 56 px, avec ou sans courbe.
- **Adaptatif** : s'ajuste aux colonnes étroites, jusqu'à 150 px de large environ.
- **Éditeur visuel** pour les options principales.
- Suit ton thème (clair ou sombre) et respecte `prefers-reduced-motion`.

## Dispositions

![Disposition compacte](docs/images/compact.png)

![Disposition compacte avec courbe](docs/images/compact-graph.png)

Thème clair :

![Thème clair](docs/images/default-light.png)

### Cartes étroites

La carte mesure sa propre largeur et réduit l'icône, le texte et les badges dans les colonnes étroites, par exemple une demi-largeur sur téléphone. Sous 215 px environ, la courbe d'une carte compacte se réduit à la place restante entre le texte et les badges. Largeurs montrées ci-dessous : 150, 190, 230 et 330 px.

![Disposition par défaut à plusieurs largeurs](docs/images/responsive-default.png)

![Disposition compacte avec courbe à plusieurs largeurs](docs/images/responsive-compact-graph.png)

## Installation

### Marketplace de Home Assistant ou HACS (recommandé)

Utilise un des boutons en haut de la page, ou ajoute le dépôt à la main :

1. Ouvre **Paramètres → Marketplace** (ou **HACS**) → menu **⋮** → **Dépôts personnalisés**.
2. Colle `https://github.com/julienRobertJob/jro-room-card`, choisis le type **Tableau de bord** (*Plugin* dans les anciennes versions), puis **Ajouter**.
3. Télécharge **JRO Room Card**.
4. Recharge le navigateur (Ctrl+F5). La ressource du tableau de bord est ajoutée automatiquement.

Si tu gères les ressources en YAML, ajoute celle-ci toi-même :

```yaml
lovelace:
  resources:
    - url: /local/community/jro-room-card/jro-room-card.js
      type: module
```

### Manuelle

1. Télécharge `jro-room-card.js` depuis la [dernière version](https://github.com/julienRobertJob/jro-room-card/releases/latest) et copie-le dans `/config/www/`.
2. Ouvre **Paramètres → Tableaux de bord → ⋮ → Ressources** (active le *mode avancé* dans ton profil si le menu n'apparaît pas).
3. Ajoute l'URL `/local/jro-room-card.js` avec le type **Module JavaScript**.
4. Recharge le navigateur.

## Utilisation

Ajoute une carte depuis le sélecteur (cherche *JRO Room Card*) ou colle du YAML :

```yaml
type: custom:jro-room-card
name: Cuisine
icon: mdi:stove
temperature: sensor.cuisine_temperature
humidity: sensor.cuisine_humidite
climate: climate.cuisine_radiateur
```

Seul `temperature` est obligatoire. D'autres exemples sont dans [`examples/`](examples).

## Options

| Option | Type | Défaut | Description |
|---|---|---|---|
| `temperature` | entité | **obligatoire** | Capteur de température. |
| `name` | texte | – | Nom affiché près de la température. |
| `icon` | icône | `mdi:thermometer` | Toute icône `mdi:` ou autre icône Home Assistant. |
| `humidity` | entité | – | Capteur d'humidité. Affiche le badge d'humidité. |
| `climate` | entité | – | Radiateur ou thermostat. Affiche le badge de consigne et pilote l'animation du halo. |
| `show_graph` | booléen | `true` | Affiche la courbe d'historique. |
| `graph_hours` | nombre | `24` | Heures d'historique dans la courbe (1 à 168). |
| `compact` | booléen | automatique | Disposition sur une ligne. Actif par défaut quand `show_graph` vaut `false`. |
| `humidity_alert` | nombre | `65` | Humidité (%) à partir de laquelle le badge passe au rouge. |
| `color_thresholds` | liste | voir ci-dessous | Échelle de couleurs de la température. |

L'éditeur visuel couvre toutes les options sauf `color_thresholds`, à modifier en YAML.

### Seuils de couleur

Chaque entrée est `{ value, color }`. La carte utilise la couleur du dernier seuil dont `value` est inférieure ou égale à la température. Les couleurs acceptent les valeurs hexadécimales, les noms CSS et `var(--...)`.

Échelle par défaut :

```yaml
color_thresholds:
  - { value: -100, color: "#008cff" }   # sous 17
  - { value: 17,   color: "#ffd228" }   # 17 à 18
  - { value: 18,   color: "#ff9628" }   # 18 à 20
  - { value: 20,   color: "#ff7314" }   # 20 à 22
  - { value: 22,   color: "#ff2828" }   # 22 et plus
```

Commence la liste par une valeur très basse (comme `-100`) pour que chaque température ait une couleur.

## Comportement

- **États du radiateur** d'après l'entité `climate` : `hvac_action: heating` donne *chauffe* (bande colorée en bas, badge de consigne en rouge), l'état `off` donne *éteint* (pas de halo), tout le reste donne *repos*. Sans entité `climate`, la carte reste au *repos*. La carte ne compare pas la température à la consigne : elle reprend ce que le radiateur déclare.
- **Badge de consigne** : il apparaît quand l'entité `climate` a un attribut `temperature`.
- **Courbe** : le capteur de température doit être enregistré par l'[enregistreur](https://www.home-assistant.io/integrations/recorder/). Elle se rafraîchit toutes les cinq minutes. Sans badge, la courbe va jusqu'au bord droit.
- **Capteur indisponible** : la carte affiche `—` et une couleur neutre.
- **Toucher la carte** ouvre la fenêtre d'informations de l'entité `climate`, ou du capteur de température s'il n'y en a pas.
- **Disposition** : dans une vue en sections, une carte compacte occupe une ligne. Si tu définis `grid_options`, retire `rows: auto` pour garder une seule ligne.

## Thème

La carte lit ces variables du thème Home Assistant, elle suit donc ton thème :

`--primary-text-color`, `--secondary-text-color`, `--disabled-text-color`, `--card-background-color`, `--ha-card-border-radius`, `--primary-color`, `--blue-color`, `--red-color`.

## Dépannage

**Custom element doesn't exist: jro-room-card**
La ressource n'est pas chargée. Vérifie **Paramètres → Tableaux de bord → Ressources**, puis recharge le navigateur sans cache (Ctrl+F5). Sur l'app mobile, vide le cache de l'interface dans les réglages de l'app.

**La courbe est vide**
Vérifie que le capteur est enregistré (qu'il n'est pas exclu dans la configuration de `recorder`) et qu'il a un historique. Un capteur tout juste créé a besoin de quelques relevés.

**L'éditeur visuel affiche des champs vides**
L'éditeur demande une version récente de Home Assistant. En YAML, tout fonctionne sur les versions plus anciennes.

**Le badge d'humidité n'apparaît pas**
Il n'apparaît que si `humidity` est renseigné et que le capteur a un état numérique.

## Développement

La carte est un seul fichier JavaScript, sans étape de build. Vérifie-la avec `node --check jro-room-card.js`.

Pour publier une version :

1. Mets à jour `JRO_VERSION` dans `jro-room-card.js` et ajoute une entrée à `CHANGELOG.md`.
2. Fais un commit, puis un tag : `git tag v1.0.1 && git push --tags`.
3. Le workflow `Release` vérifie que le tag correspond à `JRO_VERSION` et publie une version GitHub avec le fichier joint.

## Contribuer

Les issues et les pull requests sont les bienvenues. Pour un bug, indique ton YAML, ta version de Home Assistant et une capture d'écran.

## Licence

[MIT](LICENSE)
