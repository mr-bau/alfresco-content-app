//https://github.com/mr-bau/alfresco-customisations/blob/default/mrbau-alfresco-platform/src/main/resources/alfresco/module/mrbau-alfresco-platform/model/archiveModel.xml
//https://github.com/mr-bau/alfresco-customisations/blob/default/mrbau-alfresco-platform/src/main/resources/alfresco/module/mrbau-alfresco-platform/messages/archiveModel.properties

// * Base Type
// ================
// title: "doc",      name : "mrba:archiveDocument",

// * Document Types
// ================
// title: "Angebot",                    name : "mrba:offer",
// title: "Auftrag",                    name : "mrba:order",
// title: "Vergabeverhandlungsprotokoll",name : "mrba:orderNegotiationProtocol",
// title: "Zahlungsvereinbarungen",     name : "mrba:frameworkContract",
// title: "Lieferschein",               name : "mrba:deliveryNote",
// title: "Rechnung",                   name : "mrba:invoice",
// title: "Rechnungsprüfblatt"          name : "mrba:invoiceReviewSheet",
// title: "Preisliste extern"           name : "mrba:priceListExternal",
// title: "Preisliste intern"           name : "mrba:priceListInternal",
// title: "Sonstiger Beleg",            name : "mrba:miscellaneousDocument",

// title: "Vertragsdokument",           name : "mrba:contractDocument"
// title: "Mietvertrag",                name : "mrba:rentContract"
// title: "Kündigungsverzicht",         name : "mrba:contractCancellationWaiver"
// title: "Wartungsvertrag",            name : "mrba:maintenanceContract"
// title: "All-In",                     name : "mrba:allInContract"
// title: "Lizenzvertrag",              name : "mrba:licenseContract"
// title: "Finanzierungsvertrag",       name : "mrba:financingContract"
// title: "Werkvertrag",                name : "mrba:workContract"
// title: "Kündigung",                  name : "mrba:contractCancellation"
// title: "Sonstiger Vertrag",          name : "mrba:miscellaneousContractDocument"

//
// * Associations
// ================
// mrba:offer                     mrba:offer
// mrba:addonOffer                mrba:offer
// mrba:order                     mrba:order
// mrba:addonOrder                mrba:order
// mrba:frameworkContract         mrba:frameworkContract
// mrba:deliveryNote              mrba:deliveryNote
// mrba:invoice                   mrba:invoice
// mrba:partialInvoice            mrba:invoice
// mrba:archiveDocument           mrba:archiveDocument
// mrba:document                  mrba:document

// mrba:cancelledContract         mrba:contractDocument
// mrba:contractDocument          mrba:contractDocument

// The declarations are split into ./doc/* - this file re-exports them to keep existing import paths stable.
export * from './doc/mrbau-doc-pipes';
export * from './doc/mrbau-doc-enums';
export * from './doc/mrbau-doc-interfaces';
export * from './doc/mrbau-archive-model';
