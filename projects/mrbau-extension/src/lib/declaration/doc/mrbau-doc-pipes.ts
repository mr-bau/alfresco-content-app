import type { NodeAssociationEntry } from '@alfresco/js-api';
import { Pipe, PipeTransform } from '@angular/core';

@Pipe({name: 'mrbauArchiveNodeTypeLabel'})
export class MRBauArchiveNodeTypeLabelPipe implements PipeTransform {
  readonly data = {
    "mrba:archiveDocument":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.ARCHIVE_DOCUMENT",
    "mrba:offer":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.OFFER",
    "mrba:order":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.ORDER",
    "mrba:orderNegotiationProtocol":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.ORDER_NEGOTIATION_PROTOCOL",
    "mrba:frameworkContract":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.FRAMEWORK_CONTRACT",
    "mrba:deliveryNote":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.DELIVERY_NOTE",
    "mrba:invoiceReviewSheet":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.INVOICE_REVIEW_SHEET",
    "mrba:invoice":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.INVOICE",
    "mrba:miscellaneousDocument":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.MISCELLANEOUS_DOCUMENT",
    "mrba:monition":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.MONITION", // Mahnung
    "mrba:guarantee":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.GUARANTEE", // Garantie
    "mrba:liabilityEscrow":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.LIABILITYESCROW", //Haftrücklass
    "mrba:financialRetention":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.FINANCIALRETENTION", // Deckungsrücklass
    "mrba:contractGuarantee":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.CONTRACTGUARANTEE", //Erfüllungsgarantie
    "mrba:noteDocument":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.NOTEDOCUMENT", // Bescheid
    "mrba:priceListExternal":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.PRICELISTEXTERNAL", // Preisliste extern
    "mrba:priceListInternal":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.PRICELISTINTERNAL", // Preisliste intern

    "mrba:contractDocument":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.CONTRACT_DOCUMENT",
    "mrba:rentContract":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.RENT_CONTRACT",
    "mrba:contractCancellationWaiver":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.CONTRACT_CANCELLATION_WAIVER",
    "mrba:maintenanceContract":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.MAINTENANCE_CONTRACT",
    "mrba:allInContract":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.ALL_IN_CONTRACT",
    "mrba:licenseContract":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.LICENSE_CONTRACT",
    "mrba:financingContract":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.FINANCING_CONTRACT",
    "mrba:workContract":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.WORK_CONTRACT",
    "mrba:contractCancellation":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.CONTRACT_CANCELLATION",
    "mrba:miscellaneousContractDocument":"MRBAU_EXTENSION.MRBA_ARCHIVE_MODEL.MISCELLANEOUS_CONTRACT_DOCUMENT",
  };
  transform(value: keyof typeof this.data): string {
    const result = this.data[value];
    return (result) ? result : value;
  }
}

@Pipe({name: 'mrbauNodeAssociationEntryFilterPipeImpure', pure: false, standalone: true})
export class MRBauNodeAssociationEntryFilterPipeImpure implements PipeTransform {
  transform(values: NodeAssociationEntry[], ...args: any[]): NodeAssociationEntry[] {
    return values ? values.filter(v => v.entry.association?.assocType == args[0]) : values;
  }
}
