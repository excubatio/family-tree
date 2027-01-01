/**
 * Hand-curated portrait list for chart nodes and the detail drawer.
 *
 * The archive's attached images are overwhelmingly record scans (census
 * pages, draft cards, gravestones, clippings) — only a handful are actual
 * portraits. This list maps person ids to the repo-relative path of a real
 * portrait, curated by title review on 2027-01-01. Excluded on purpose:
 * gravestone photos (O_WOOD_14), a camera-timestamp photo shared by two
 * people (O_IRSH_1), and second copies. Review against the actual images
 * with human eyes when convenient, and extend as family photos are added.
 *
 * Keys are person ids; values are repo-relative media paths.
 */
export const PORTRAITS = {
  'buff:I_ESTE_9':
    'ancestry-archive/buff/people/Harrell_Evelyn-Haynes_1869_212219755670/media-f5f9a95e-927c-4a1b-9ad0-c6655c78b643.jpg',
  'buff:I_WOOD_15':
    'ancestry-archive/buff/people/Woodbery_Thomas-Dee_1882_212219754005/media-d0ed1c3c-4ac3-4aed-9f9d-d450ec77570c.jpg',
  'buff:I_WOOD_3':
    'ancestry-archive/buff/people/Woodbery_Richard-Collins_1882_212201938800/media-e06d0835-9707-40b1-961a-8e352a2e7023.jpg',
  'buff:I_WOOD_7':
    'ancestry-archive/buff/people/Woodbery_Robert-McTyer_1908_212219754119/media-8fe49ae8-00f0-40da-8c5f-6bac083f2c67.jpg',
  'patten:I_GERM_1':
    'ancestry-archive/patten/people/Wiebelhaus_Herman_1826_27574787931/media-18bd33fb-4bf9-488c-9e3d-1b066a2d5be8.jpg',
  'patten:I_GERM_2':
    'ancestry-archive/patten/people/Pietz_Ann-Marie_1843_162221338385/media-4af0875e-7d20-4448-a03c-d6685cfd1285.jpg',
  'patten:I_PATN_25':
    'ancestry-archive/patten/people/Loftis_Thomas-E._1875_162223104344/media-ee93f4e5-d97d-4fc5-9218-cb52db4c4eba.jpg',
};

/** Portrait path for a person id, or null. */
export function portraitOf(personId) {
  return PORTRAITS[personId] ?? null;
}
