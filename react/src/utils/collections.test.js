import {
  getBadges,
  getDisplayFields,
  getLabel,
  getMatchReason,
  getSectionedFields,
  getTitle,
  getUrl,
  setCellSetLabelLookups,
} from "./collections";

describe("getSectionedFields", () => {
  const csd = (overrides = {}) => ({
    _id: "CSD/abc123",
    Citation: "Sikkema (2023) Nat Med",
    dataset_identifier: "4cb45d80-499a-48ae-a056-c71ac352c94",
    dataset_name: "An integrated cell atlas of the human lung.",
    species: "Homo sapiens",
    disease_status: "Normal",
    anatomical_structure: "respiratory_system",
    tissue_annotation: "UBERON:0002048: 584944",
    collection_id: "6f6d381a-7701-4781-935c-db10d30de293",
    assay_summary: "EFO:0009922: 584944",
    cluster_annotation: "author_cell_type",
    embedding: "X_umap",
    donor_id_count: "107",
    filtered_cell_count: 480000,
    cell_count: 584944,
    cluster_summary: "61",
    median_of_median_silhouette: "0.7789361625482383",
    median_of_f_beta_scores: "0.8242319077268552",
    mean_silhouette: "0.7337227811745746",
    cellxgene_collection: "6f6d381a-7701-4781-935c-db10d30de293",
    cellxgene_dataset: "b351804c-293e-4aeb-9c4c-043db67f4540",
    ...overrides,
  });

  it("groups fields into the specified sections in order", () => {
    const result = getSectionedFields(csd());
    expect(result.map((s) => s.section)).toEqual([
      "Context",
      "Provenance",
      "Analysis Metadata",
      "CKN Filtering Criteria",
      "Post-filtering Dataset Metadata",
      "Post-filtering Dataset Statistics",
      "Additional",
    ]);
  });

  it("labels the cluster annotation as the annotation level", () => {
    const analysis = getSectionedFields(csd()).find((s) => s.section === "Analysis Metadata");
    expect(analysis.fields[0]).toMatchObject({
      key: "cluster_annotation",
      label: "Annotation level",
    });
  });

  it("carries the filtering criteria as static text", () => {
    const criteria = getSectionedFields(csd()).find((s) => s.section === "CKN Filtering Criteria");
    expect(criteria.fields).toEqual([]);
    expect(criteria.description).toMatch(/^Only human normal adult cells/);
    expect(criteria.info).toBe("Criteria used in CKN to filter human normal adult cells");
  });

  it("reads cluster count from cluster_summary", () => {
    // cell_set_count, the key this row used to read, exists in no CSD document,
    // so the row never rendered.
    const stats = getSectionedFields(csd()).find(
      (s) => s.section === "Post-filtering Dataset Statistics",
    );
    expect(stats.fields.find((f) => f.label === "Cluster count").value).toBe("61");
  });

  it("reads the median silhouette from median_of_median_silhouette", () => {
    // The row previously read mean_silhouette under a "Median" label.
    const stats = getSectionedFields(
      csd({ median_of_median_silhouette: "0.61", mean_silhouette: "0.42" }),
    ).find((s) => s.section === "Post-filtering Dataset Statistics");
    expect(stats.fields.find((f) => f.label === "Median of median silhouette score").value).toBe(
      "0.61",
    );
  });

  it("shows the post-filter cell count and leaves the dataset total out", () => {
    const stats = getSectionedFields(csd()).find(
      (s) => s.section === "Post-filtering Dataset Statistics",
    );
    expect(stats.fields.find((f) => f.label === "Cell count").value).toBe(480000);
    const keys = getSectionedFields(csd()).flatMap((s) => s.fields.map((f) => f.key));
    expect(keys).not.toContain("cell_count");
  });

  it("merges unspecified attributes into the curated Additional section", () => {
    // The design names four quality statistics under "Additional". Identifiers
    // are not curated slots, but the panel never hides a populated attribute --
    // they join the same section rather than opening a second one of that name.
    const sections = getSectionedFields(csd());
    expect(sections.filter((s) => s.section === "Additional")).toHaveLength(1);
    const additional = sections.find((s) => s.section === "Additional");
    const keys = additional.fields.map((f) => f.key);
    expect(keys).toEqual(
      expect.arrayContaining(["mean_silhouette", "collection_id", "dataset_identifier"]),
    );
    // The curated statistic keeps the design's label, not the collection map's.
    expect(additional.fields.find((f) => f.key === "mean_silhouette").label).toBe(
      "Mean of median silhouette score",
    );
    // Curated rows come first, so the section opens as the design shows it.
    expect(keys.indexOf("mean_silhouette")).toBeLessThan(keys.indexOf("collection_id"));
  });

  it("drops fields with empty values", () => {
    const result = getSectionedFields(csd({ assay_summary: undefined, disease_status: "" }));
    const metadata = result.find((s) => s.section === "Post-filtering Dataset Metadata");
    const labels = metadata.fields.map((f) => f.label);
    expect(labels).not.toContain("Assay");
    expect(labels).not.toContain("Disease");
  });

  it("omits a section when all its fields are empty", () => {
    const result = getSectionedFields(
      csd({
        cellxgene_collection: undefined,
        cellxgene_dataset: undefined,
        dataset_name: undefined,
      }),
    );
    expect(result.map((s) => s.section)).not.toContain("Provenance");
  });

  it("warns that the CELLxGENE dataset link is a file download", () => {
    // The two Provenance links look interchangeable but are not: the collection
    // one opens a page, the dataset one pulls a multi-hundred-MB .h5ad. The
    // design's wording keeps "download" in the label for that reason.
    const provenance = getSectionedFields(csd()).find((s) => s.section === "Provenance");
    expect(provenance.fields.map((f) => f.label)).toEqual([
      "CELLxGENE collection",
      "Dataset name",
      "CELLxGENE data download (.h5ad)",
    ]);
  });

  it("resolves additive (non-config) keys from the raw document", () => {
    const result = getSectionedFields(csd({ assay_summary: "spatial transcriptomics" }));
    const metadata = result.find((s) => s.section === "Post-filtering Dataset Metadata");
    const assay = metadata.fields.find((f) => f.label === "Assay");
    expect(assay.value).toBe("spatial transcriptomics");
    expect(assay.url).toBeNull();
  });

  it("returns null for a collection without a section config", () => {
    expect(getSectionedFields({ _id: "GS/xyz", label: "Some gene" })).toBeNull();
  });

  it("applies a field's declared transform to the displayed value", () => {
    // anatomical_structure holds slugs; the config declares humanizeSlug on it.
    const result = getSectionedFields(csd({ anatomical_structure: "respiratory_system" }));
    const values = result.flatMap((s) => s.fields).map((f) => f.value);
    expect(values).toContain("Respiratory system");
    expect(values).not.toContain("respiratory_system");
  });
});

describe("getSectionedFields for cell sets", () => {
  // Mirrors a real CS document from the phenotypes graph. ontology_purl is
  // omitted deliberately: only ~27% of cell sets carry one.
  const cs = (overrides = {}) => ({
    _id: "CS/23vh3ujg2hl8",
    author_cell_term: "Endothelial-cell-(APC)",
    species: "Homo sapiens",
    anatomical_structure: "UBERON:0001004",
    cell_count: "2573",
    cluster_cell_count: "2573",
    publication: "10.1038/s41586-020-2157-4",
    dataset_name: "Construction of a human cell landscape at single-cell level",
    cellxgene_collection:
      "cellxgene.cziscience.com/collections/38833785-fac5-48fd-944a-0f62a4c23ed1",
    cellxgene_dataset:
      "datasets.cellxgene.cziscience.com/74c3403a-451c-4a62-84e0-d8a8e45c7ea7.h5ad",
    biomarker_combination: "ACKR1",
    binary_gene_set: "SOCS3,PECAM1,AQP1",
    expressed_genes: "SOCS3,PECAM1,AQP1",
    precision: "0.4738775510204082",
    recall: "0.451224251846094",
    on_target: "0.4645175337791443",
    true_positive: "1161",
    false_positive: "1289",
    false_negative: "1412",
    silhouette_score: "0.3091264712456943",
    mean_silhouette: "0.2084425850391535",
    median_silhouette: "0.3091264712456943",
    first_quartile_silhouette: "0.0497852666476713",
    third_quartile_silhouette: "0.4581237329257807",
    standard_deviation_of_silhouette: "0.322763275328126",
    ...overrides,
  });

  const section = (name, doc = cs()) => getSectionedFields(doc).find((s) => s.section === name);

  it("groups fields into the specified sections in order", () => {
    expect(getSectionedFields(cs()).map((s) => s.section)).toEqual([
      "Context",
      "Provenance",
      // No Analysis Metadata: the fixture carries no cluster_annotation, so
      // that section is empty and drops out.
      "CKN Filtering Criteria",
      "Post-filtering Cell Set Metadata",
      "Post-filtering Cell Set Statistics",
      "Markers & Selectively Expressed Genes",
      "Biomarker Combination Metrics",
      "Additional",
    ]);
  });

  it("opens with the author's annotation and the publication", () => {
    expect(section("Context").fields.map((f) => f.label)).toEqual([
      "Author cell set annotation",
      "Publication",
    ]);
  });

  describe("names the publication and anatomical structure (nlm-ckn#358)", () => {
    afterEach(() => setCellSetLabelLookups(null));

    const row = (sectionName, key) => section(sectionName).fields.find((f) => f.key === key);

    it("shows the citation and structure name, keeping their links", () => {
      setCellSetLabelLookups({
        publications: { "10.1038/s41586-020-2157-4": "Han (2020) Nature" },
        anatomical_structures: { "UBERON:0001004": "respiratory system" },
      });
      expect(row("Context", "publication")).toMatchObject({
        value: "Han (2020) Nature",
        url: "https://doi.org/10.1038/s41586-020-2157-4",
      });
      expect(row("Post-filtering Cell Set Metadata", "anatomical_structure")).toMatchObject({
        value: "respiratory system",
        url: "http://purl.obolibrary.org/obo/UBERON_0001004",
      });
    });

    it("falls back to the identifier when the lookups do not name it", () => {
      expect(row("Context", "publication").value).toBe("10.1038/s41586-020-2157-4");
      expect(row("Post-filtering Cell Set Metadata", "anatomical_structure").value).toBe(
        "UBERON:0001004",
      );
    });
  });

  it("reports the cell set statistics post-filtering, once each", () => {
    expect(section("Post-filtering Cell Set Statistics").fields.map((f) => f.label)).toEqual([
      "Cell count",
      "Median silhouette score",
    ]);
    const keys = getSectionedFields(cs()).flatMap((s) => s.fields.map((f) => f.key));
    expect(keys).not.toContain("cluster_cell_count");
    expect(keys).not.toContain("silhouette_score");
  });

  it("names the Cell Ontology term as the cell type when the cell set carries one", () => {
    const metadata = (doc) => section("Post-filtering Cell Set Metadata", doc).fields;
    expect(metadata(cs({ ontology_purl: "CL:0000128" })).at(-1)).toMatchObject({
      label: "Cell Type",
      url: "http://purl.obolibrary.org/obo/CL_0000128",
    });
    expect(metadata(cs()).map((f) => f.label)).not.toContain("Cell Type");
  });

  it("shows the binary gene set but not the expressed genes it repeats", () => {
    expect(section("Markers & Selectively Expressed Genes").fields.map((f) => f.key)).toEqual([
      "biomarker_combination",
      "binary_gene_set",
    ]);
    const keys = getSectionedFields(cs()).flatMap((s) => s.fields.map((f) => f.key));
    expect(keys).not.toContain("expressed_genes");
  });

  it("scores the biomarker combination, with true negatives marked unused", () => {
    const metrics = section("Biomarker Combination Metrics").fields;
    expect(metrics.map((f) => f.label)).toEqual([
      "Precision: TP/(TP+FP)",
      "Recall: TP/(TP+FN)",
      "On-target fraction",
      "True positives (TP)",
      "False positives (FP)",
      "False negatives (FN)",
      "True negatives (TN)",
    ]);
    expect(metrics.at(-1).value).toBe("Not used in calculation");
  });

  it("links the CELLxGENE collection through the shipped collection map", () => {
    const collection = section("Provenance").fields.find((f) => f.label === "CELLxGENE collection");
    expect(collection.url).toBe(
      "https://cellxgene.cziscience.com/collections/38833785-fac5-48fd-944a-0f62a4c23ed1",
    );
  });
});

// Exercises the shipped collection maps rather than a fixture, because these
// URLs are only correct if the config names the field that actually holds a
// resolvable identifier. Both cases below shipped broken.
describe("getSectionedFields for marker sets", () => {
  const layout = (doc) =>
    getSectionedFields(doc).map(({ section, info, fields }) => ({
      section,
      info: Boolean(info),
      rows: fields.map((f) => [f.label, f.value]),
    }));

  it("shows a biomarker combination's markers and the F-beta score that grades them", () => {
    expect(layout({ _id: "BMC/k", markers: "GZMK,ENSG00000277734", f_beta_score: "0.63" })).toEqual(
      [
        {
          section: "Markers & Selectively Expressed Genes",
          info: true,
          rows: [["Biomarker combination", "GZMK,ENSG00000277734"]],
        },
        { section: "Biomarker Combination Metrics", info: true, rows: [["F-beta score", "0.63"]] },
      ],
    );
  });

  it("shows a binary gene set's markers and its mean binary score", () => {
    expect(layout({ _id: "BGS/k", markers: "GZMK,CD3E", mean_binary_score: "0.95" })).toEqual([
      {
        section: "Markers & Selectively Expressed Genes",
        info: true,
        rows: [["Binary gene set", "GZMK,CD3E"]],
      },
      { section: "Binary Score", info: true, rows: [["Mean binary score", "0.95"]] },
    ]);
  });
});

describe("outbound links from the shipped collection maps", () => {
  it("points a cell set dataset at the bare CELLxGENE dataset UUID", () => {
    // dataset_identifier carries a "__<tissue>" suffix that CELLxGENE 404s on;
    // the unsuffixed UUID lives in version.
    const csd = {
      _id: "CSD/ad9529a3-0937-4177-9732-31dee15188c1__bone_marrow",
      dataset_identifier: "ad9529a3-0937-4177-9732-31dee15188c1__bone_marrow",
      version: "ad9529a3-0937-4177-9732-31dee15188c1",
    };
    expect(getUrl(csd)).toBe(
      "https://cellxgene.cziscience.com/e/ad9529a3-0937-4177-9732-31dee15188c1.cxg/",
    );
  });

  it("resolves a publication DOI through doi.org", () => {
    // publication_doi is a bare DOI, so it needs the resolver prefix to be a URL.
    const pub = {
      _id: "PUB/10.7554-elife.62522",
      publication_doi: "10.7554/elife.62522",
    };
    expect(getUrl(pub)).toBe("https://doi.org/10.7554/elife.62522");

    const doi = getDisplayFields(pub).find((field) => field.key === "publication_doi");
    expect(doi.url).toBe("https://doi.org/10.7554/elife.62522");
  });

  it("links the publication card's citation to its DOI (nlm-ckn#364)", () => {
    const pub = {
      _id: "PUB/10.7554-elife.62522",
      Citation: "Smith (2021) eLife",
      publication_doi: "10.7554/elife.62522",
    };
    const rows = getSectionedFields(pub).flatMap((s) => s.fields);
    expect(rows.find((f) => f.key === "Citation")).toMatchObject({
      label: "Publication",
      value: "Smith (2021) eLife",
      url: "https://doi.org/10.7554/elife.62522",
    });
    // The specification still drops the DOI row itself.
    expect(rows.map((f) => f.key)).not.toContain("publication_doi");
  });

  it("leaves the citation unlinked when the DOI is empty", () => {
    const pub = { _id: "PUB/x", Citation: "Smith (2021) eLife", publication_doi: "" };
    const citation = getSectionedFields(pub)
      .flatMap((s) => s.fields)
      .find((f) => f.key === "Citation");
    expect(citation.url).toBeNull();
  });
});

describe("getLabel for multi-organ cell set datasets", () => {
  // A multi-organ dataset yields one CSD document per organ, all sharing the
  // same Name. The label appends the organ so the rows can be told apart
  // (nlm-ckn#303), and quotes the dataset title rather than chaining dashes
  // (nlm-ckn#334).
  const multiOrgan = (organ) => ({
    _id: `CSD/78819b62-0699-4672-8dc8-d9317b04d255__${organ}`,
    _key: `78819b62-0699-4672-8dc8-d9317b04d255__${organ}`,
    Name: "Domínguez Conde (2022) Science - Global",
    Citation: "Domínguez Conde (2022) Science",
    anatomical_structure: organ,
    version: "78819b62-0699-4672-8dc8-d9317b04d255",
  });

  const without = (item, ...fields) => {
    const copy = { ...item };
    for (const field of fields) delete copy[field];
    return copy;
  };

  it("distinguishes documents that share a Name", () => {
    expect(getLabel(multiOrgan("liver"))).toBe(
      'Domínguez Conde (2022) Science - "Global" for liver',
    );
    expect(getLabel(multiOrgan("bone_marrow"))).toBe(
      'Domínguez Conde (2022) Science - "Global" for bone marrow',
    );
  });

  it("omits the organ when the document does not carry one", () => {
    expect(getLabel(without(multiOrgan("liver"), "anatomical_structure"))).toBe(
      'Domínguez Conde (2022) Science - "Global"',
    );
  });

  it("leaves a Name that does not start with the Citation unquoted", () => {
    expect(getLabel({ ...multiOrgan("liver"), Citation: "Other (2020) Cell" })).toBe(
      "Domínguez Conde (2022) Science - Global for liver",
    );
  });

  it("keeps the label's own casing in the page title", () => {
    const han = {
      _id: "CSD/74c3403a-451c-4a62-84e0-d8a8e45c7ea7__bone_marrow",
      _key: "74c3403a-451c-4a62-84e0-d8a8e45c7ea7__bone_marrow",
      Name: "Han (2020) Nature - Construction of a human cell landscape at single-cell level",
      Citation: "Han (2020) Nature",
      anatomical_structure: "bone_marrow",
      version: "74c3403a-451c-4a62-84e0-d8a8e45c7ea7",
    };
    expect(getTitle(han)).toBe(
      'Cell Set Dataset: Han (2020) Nature - "Construction of a human cell landscape at single-cell level" for bone marrow',
    );
  });

  it("leaves the key fallback label undecorated", () => {
    expect(getLabel(without(multiOrgan("liver"), "Name", "Citation"))).toBe(
      "78819b62-0699-4672-8dc8-d9317b04d255__liver",
    );
  });

  it("leaves other collections alone", () => {
    expect(getLabel({ _id: "CL/0000000", label: "cell", anatomical_structure: "liver" })).toBe(
      "cell",
    );
  });
});

describe("getLabel for cell sets", () => {
  // A cell set label mirrors the cell set dataset label, reading the citation
  // and anatomical structure name from lookups keyed by the references (#266).
  const cs = {
    _id: "CS/0kw5mi0nr49p",
    _key: "0kw5mi0nr49p",
    author_cell_term: "Stromal-2-(NPY+)",
    publication: "10.1038/s41586-021-03852-1",
    dataset_name: "Cells of the human intestinal tract mapped across space and time",
    anatomical_structure: "UBERON:0001555",
  };

  afterEach(() => setCellSetLabelLookups(null));

  it("reads term, citation, quoted dataset and anatomical structure", () => {
    setCellSetLabelLookups({
      publications: { "10.1038/s41586-021-03852-1": "Elmentaite (2021) Nature" },
      anatomical_structures: { "UBERON:0001555": "digestive tract" },
    });
    expect(getLabel(cs)).toBe(
      'Stromal-2-(NPY+) in Elmentaite (2021) Nature - "Cells of the human intestinal tract mapped across space and time" for digestive tract',
    );
  });

  it("leaves out the parts the lookups do not name", () => {
    expect(getLabel(cs)).toBe(
      'Stromal-2-(NPY+) in "Cells of the human intestinal tract mapped across space and time"',
    );
  });
});

describe("getBadges", () => {
  // The ETL stores is_reference_dataset as the string "True"/"False" although
  // the schema declares a boolean, so both spellings must be read.
  const csd = (overrides = {}) => ({
    _id: "CSD/25b62707__kidney",
    anatomical_structure: "kidney",
    ...overrides,
  });

  it("marks a reference dataset, naming its anatomical structure", () => {
    expect(getBadges(csd({ is_reference_dataset: "True" }))).toEqual([
      {
        key: "reference",
        text: "Reference",
        tooltip: "Reference dataset for kidney, used to classify other cell set data",
      },
    ]);
  });

  it("accepts a real boolean and replaces underscores in the structure name", () => {
    const [badge] = getBadges(
      csd({ is_reference_dataset: true, anatomical_structure: "skin_of_body" }),
    );
    expect(badge.tooltip).toBe(
      "Reference dataset for skin of body, used to classify other cell set data",
    );
  });

  it("drops the structure from the tooltip when the document has none", () => {
    const [badge] = getBadges(csd({ is_reference_dataset: "True", anatomical_structure: "" }));
    expect(badge.tooltip).toBe("Reference dataset, used to classify other cell set data");
  });

  it.each([["False"], [false], [undefined], [null]])("returns no badges for %p", (value) => {
    expect(getBadges(csd({ is_reference_dataset: value }))).toEqual([]);
  });
});

describe("getMatchReason", () => {
  const match = (tier, field, value) => ({ _match: { tier, field, value } });
  const tCell = { _id: "CL/0000084", label: "T cell" };
  const btla = { _id: "PR/Q7Z6A9", gene_symbol: "BTLA", label: "B- and T-lymphocyte attenuator" };

  it.each([
    [
      "a synonym",
      { ...tCell, ...match("synonym", "hasExactSynonym", "T-lymphocyte") },
      "Synonym: T-lymphocyte",
    ],
    [
      "an identifier field",
      {
        _id: "CHEMBL/4298128",
        label: "elexacaftor",
        ...match("identifier", "uniprot_id", "P13569"),
      },
      "UniProt ID: P13569",
    ],
    [
      "a label field the row does not show",
      { ...btla, ...match("label", "label", btla.label) },
      "Protein name: B- and T-lymphocyte attenuator",
    ],
    [
      "the node's own ID",
      { _id: "UBERON/0002048", label: "lung", ...match("identifier", "_search", "UBERON_0002048") },
      "UBERON:0002048",
    ],
    [
      "the label shown, in an ontology",
      { ...tCell, ...match("label", "label", "T cell") },
      "CL:0000084",
    ],
    [
      "a synonym the label already shows",
      { ...tCell, ...match("synonym", "hasExactSynonym", "T-cell") },
      "CL:0000084",
    ],
    [
      "no reason, in an ontology",
      { _id: "MONDO/0008903", label: "lung cancer", _match: null },
      "MONDO:0008903",
    ],
    ["no _match, in an ontology", { ...btla }, "PR:Q7Z6A9"],
  ])("explains %s", (_case, item, expected) => {
    expect(getMatchReason(item)).toBe(expected);
  });

  it.each([
    [
      "the label shown, outside the ontologies",
      {
        _id: "GS/CFTR",
        _key: "CFTR",
        gene_symbol: "CFTR",
        ...match("label", "gene_symbol", "CFTR"),
      },
    ],
    [
      "a label shown reformatted",
      { _id: "BMC/h3hq", markers: "CFTR,SLC4A4", ...match("label", "markers", "CFTR,SLC4A4") },
    ],
    ["a cell set with no reason", { _id: "CS/p0e7fm2zj8gd", _match: null }],
    ["GO, linked to QuickGO not a PURL", { _id: "GO/0008150" }],
    ["a collection with no URL config", { _id: "edges/1" }],
    ["an item with no _id", {}],
  ])("says nothing for %s", (_case, item) => {
    expect(getMatchReason(item)).toBeNull();
  });
});
