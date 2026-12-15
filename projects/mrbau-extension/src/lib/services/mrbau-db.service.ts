import { HttpClient, HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable, of  } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { ICostCarrier, IVendor } from './mrbau-conventions.service';
import { AppConfigService, AppConfigValues, AuthenticationService } from '@alfresco/adf-core';

// https://mrdms01.mrbau.at/mysql-db/mrba_vendor
// https://mrdms01.mrbau.at/mysql-db/mrba_project
// https://mrdev01.mrbau.at/mysql-db/mrba_project

export const environment = {
  production: false,
  serverUrl: 'https://mrdev01.mrbau.local/mysql-db'
  //serverUrl: 'http://localhost:5000'
  //serverUrl: 'https://mrdms01.mrbau.at/mysql-db'
  //serverUrl: 'https://mrdms02.mrbau.at/mysql-db'
};

export interface IMrbauDbService_mrba_vendor {
  mrba_companyId?: number,
  mrba_companyName: string,
  mrba_companyStreet: string,
  mrba_companyZipCode:  string,
  mrba_companyCity:  string,
  mrba_companyVatID?: string,
  mrba_companyEmail?: string,
  mrba_companyPhone?: string
}

export interface IMrbauDbService_mrba_project {
  mrba_projectId?: number,
  mrba_costCarrierNumber: string,
  mrba_projectName: string,
  auditor1?:string
  auditor2?:string,
  accountant?:string;
}

export interface IMrbauDbService_mrba_area_role {
  mrba_areaRoleId?: number;
  mrba_pattern: string; // prefix of cost centre / cost unit, '' = default
  description?: string | null;
  centralInvoiceReviewer?: string | null;
  centralController?: string | null;
  divisionManager?: string | null;
  managingDirector?: string | null;
}

export interface IMrbauDbService_mrba_invoice_rule {
  mrba_invoiceRuleId?: number;
  mrba_pattern: string; // prefix of cost centre / cost unit, '' = default rule
  invoiceCategory?: string | null; // null = all
  invoiceType?: string | null; // null = all
  minNetAmountCents?: number | null; // null = no threshold
  requireCentralInvoiceReview: boolean;
  requireCentralControl: boolean;
  requireDivisionManager: boolean;
  requireManagingDirector: boolean;
  description?: string | null;
  active: boolean;
}

export interface IMrbauResolvedAreaRole {
  value: string | null;
  pattern: string | null; // matching pattern, '' = default, null = not set
}

export interface IMrbauResolvedAreaRoles {
  centralInvoiceReviewer: IMrbauResolvedAreaRole;
  centralController: IMrbauResolvedAreaRole;
  divisionManager: IMrbauResolvedAreaRole;
  managingDirector: IMrbauResolvedAreaRole;
}

export interface IMrbauInvoiceRuleRequirements {
  source: 'area' | 'default' | 'none';
  matchedRuleIds: number[];
  requireCentralInvoiceReview: boolean;
  requireCentralControl: boolean;
  requireDivisionManager: boolean;
  requireManagingDirector: boolean;
}

// SERVICE
@Injectable({
  providedIn: 'root'
})
export class MrbauDbService {
  constructor(private http: HttpClient,
    private appConfig: AppConfigService,
    private authenticationService: AuthenticationService,
  )
  {
    const ecmhost = this.appConfig.get<string>(AppConfigValues.ECMHOST);
    //http://mrdev01.mrbau.local/ecm
    if (ecmhost.toLowerCase().indexOf('localhost') >= 0 || ecmhost.toLowerCase().indexOf('mrdev01.mrbau.') >= 0) {
      environment.serverUrl = 'https://mrdev01.mrbau.local/mysql-db';
      //environment.serverUrl = 'https://mrdms01.mrbau.at/mysql-db';
      //environment.serverUrl = 'https://mrdms02.mrbau.at/mysql-db';
      environment.production = false;
    }
    else
    {

      environment.serverUrl = window.location.origin+'/mysql-db';
      environment.production = true;
    }
    console.log('Mrbau ACA Environment:');
    console.log(ecmhost);
    console.log(environment.serverUrl);
  }

  private request(method: string, url: string, data?: any) : Observable<any>{
    const result = this.http.request(method, url, {
      body: data,
      responseType: 'json',
      observe: 'body',
      headers: this.getAuthHeaders(),
    })
    return result;
  }

  /**
   * Sends the ticket of the logged in user along, so that the database app can validate the request against ACS.
   * ADF only adds the Authorization header for ACS urls, therefore it is looked up with the ACS context root.
   */
  private getAuthHeaders() : HttpHeaders {
    const ecmContextRoot = this.appConfig.get<string>(AppConfigValues.CONTEXTROOTECM) || 'alfresco';
    return this.authenticationService.getAuthHeaders(`/${ecmContextRoot}/`, new HttpHeaders());
  }

  private getErrorMessage(error: HttpErrorResponse) : string {
    if (error.status === 0) {
      // A client-side or network error occurred. Handle it accordingly.
      return (error.message) ? error.message : 'Unbekannter Netzwerk Fehler';
    } else {
      // The backend returned an unsuccessful response code.
      // The response body may contain clues as to what went wrong.
      console.error(error);
      return (error.message) ? error.message : `Unbekannter Backend Fehler - status ${error.status}`;
    }
  }

  getVendor(id:number) : Observable<string | IVendor> {
    return this.request('GET', `${environment.serverUrl}/mrba_vendor/get/${id}`)
    .pipe(
      map((result) =>
        {
          let vendor : IMrbauDbService_mrba_vendor = result.mrba_vendor;
          return {
            "mrba:companyId" : vendor.mrba_companyId?.toString(),
            "mrba:companyName" : vendor.mrba_companyName,
            "mrba:companyStreet" : vendor.mrba_companyStreet,
            "mrba:companyZipCode" : vendor.mrba_companyZipCode,
            "mrba:companyCity" : vendor.mrba_companyCity,
            "mrba:companyVatID" : vendor.mrba_companyVatID,
            "mrba:companyEmail" : vendor.mrba_companyEmail,
            "mrba:companyPhone" : vendor.mrba_companyPhone
          } as IVendor
        }
      ),
      catchError(val => {
        return of(this.getErrorMessage(val))}
      )
    );
  }

  searchVendors(searchValue:string) : Observable<string | IVendor[]>{
    const encodedSearchValue = encodeURIComponent(searchValue);
    return this.request('GET', `${environment.serverUrl}/mrba_vendor/search?name=${encodedSearchValue}`).pipe(
      map((result) =>
        { return (result.mrba_vendors as IMrbauDbService_mrba_vendor[]).map(vendor =>
          { return {
            "mrba:companyId" : vendor.mrba_companyId?.toString(),
            "mrba:companyName" : vendor.mrba_companyName,
            "mrba:companyStreet" : vendor.mrba_companyStreet,
            "mrba:companyZipCode" : vendor.mrba_companyZipCode,
            "mrba:companyCity" : vendor.mrba_companyCity,
            "mrba:companyVatID" : vendor.mrba_companyVatID,
            "mrba:companyEmail" : vendor.mrba_companyEmail,
            "mrba:companyPhone" : vendor.mrba_companyPhone
            } as IVendor
          })
        }
      ),
      catchError(val => {
        return of(this.getErrorMessage(val))}
      )
    );
  }
  searchVendors2(searchValue:string) : Observable<IVendor[]>{
    const encodedSearchValue = encodeURIComponent(searchValue);
    //console.log(`${environment.serverUrl}/mrba_vendor/search?name=${searchValue}`)
    return this.request('GET', `${environment.serverUrl}/mrba_vendor/search?name=${encodedSearchValue}`).pipe(
      map((result) =>
        {
          return (result.mrba_vendors as IMrbauDbService_mrba_vendor[]).map(vendor =>
          { return {
            "mrba:companyId" : vendor.mrba_companyId?.toString(),
            "mrba:companyName" : vendor.mrba_companyName,
            "mrba:companyStreet" : vendor.mrba_companyStreet,
            "mrba:companyZipCode" : vendor.mrba_companyZipCode,
            "mrba:companyCity" : vendor.mrba_companyCity,
            "mrba:companyVatID" : vendor.mrba_companyVatID,
            "mrba:companyEmail" : vendor.mrba_companyEmail,
            "mrba:companyPhone" : vendor.mrba_companyPhone
            } as IVendor
          })
        }
      )
    );
  }
/*
  getVendors() : Observable<string | IVendor[]>{
    return this.request('GET', `${environment.serverUrl}/mrba_vendor`).pipe(
      map((result) =>
        { return (result.mrba_vendors as IMrbauDbService_mrba_vendor[]).map(vendor =>
          { return {
            "mrba:companyId" : vendor.mrba_companyId.toString(),
            "mrba:companyName" : vendor.mrba_companyName,
            "mrba:companyStreet" : vendor.mrba_companyStreet,
            "mrba:companyZipCode" : vendor.mrba_companyZipCode,
            "mrba:companyCity" : vendor.mrba_companyCity,
            "mrba:companyVatID" : vendor.mrba_companyVatID,
            "mrba:companyEmail" : vendor.mrba_companyEmail,
            "mrba:companyPhone" : vendor.mrba_companyPhone
            } as IVendor
          })
        }
      ),
      catchError(val => {
        return of(this.getErrorMessage(val))}
      )
    );
  }*/

  addVendor(data:IMrbauDbService_mrba_vendor) : Observable<any>{
    return this.request('POST', `${environment.serverUrl}/mrba_vendor/new`, data).pipe(
      map((result) => result),
      catchError(val => of(this.getErrorMessage(val)))
    );
  }

  updateVendor(data:IMrbauDbService_mrba_vendor) : Observable<any>{
    return this.request('POST', `${environment.serverUrl}/mrba_vendor/update`, data).pipe(
      map((result) => result),
      catchError(val => of(this.getErrorMessage(val)))
    );
  }

  getProject(costCarrierNumber:string) : Observable<string | ICostCarrier | null> {
    return this.request('GET', `${environment.serverUrl}/mrba_project/get/${costCarrierNumber}`)
    .pipe(
      map((result) =>
        {
          //console.log(result);
          let project : IMrbauDbService_mrba_project = result.mrba_project;
          if (!project) {
            return null;
          }
          return {
            "mrba:projectId" : project.mrba_projectId,
            "mrba:costCarrierNumber" : project.mrba_costCarrierNumber,
            "mrba:projectName" : project.mrba_projectName,
            "auditor1" : project.auditor1,
            "auditor2" : project.auditor2,
            "accountant" : project.accountant,
          } as ICostCarrier;
        }
      ),
      catchError(val => {
        return of(this.getErrorMessage(val))}
      )
    );
  }

  addProject(data:IMrbauDbService_mrba_project) : Observable<any>{
    return this.request('POST', `${environment.serverUrl}/mrba_project/new`, data).pipe(
      map((result) => result),
      catchError(val => of(this.getErrorMessage(val)))
    );
  }

  updateProject(data:IMrbauDbService_mrba_project) : Observable<any>{
    return this.request('POST', `${environment.serverUrl}/mrba_project/update`, data).pipe(
      map((result) => result),
      catchError(val => of(this.getErrorMessage(val)))
    );
  }

  searchProjects(searchValue:string, limit?:number) : Observable<string | ICostCarrier[]>{
    const encodedSearchValue = encodeURIComponent(searchValue);
    let request = `${environment.serverUrl}/mrba_project/search?name=${encodedSearchValue}`;
    if (limit) {
      request = request + `&limit=${limit}`;
    }
    return this.request('GET', request).pipe(
      map((result) =>
        { return (result.mrba_projects as IMrbauDbService_mrba_project[]).map(project =>
          { return {
            "mrba:projectId" : project.mrba_projectId,
            "mrba:costCarrierNumber" : project.mrba_costCarrierNumber,
            "mrba:projectName" : project.mrba_projectName,
            "auditor1" : project.auditor1,
            "auditor2" : project.auditor2,
            "accountant":project.accountant
            } as ICostCarrier
          })
        }
      ),
      catchError(val => {
        return of(this.getErrorMessage(val))}
      )
    );
  }


  getProjects() : Observable<string | ICostCarrier[]>{
    return this.request('GET', `${environment.serverUrl}/mrba_project`).pipe(
      map((result) =>
        { return (result.mrba_projects as IMrbauDbService_mrba_project[]).map(project =>
          { return {
            "mrba:projectId" : project.mrba_projectId,
            "mrba:costCarrierNumber" : project.mrba_costCarrierNumber,
            "mrba:projectName" : project.mrba_projectName,
            "auditor1" : project.auditor1,
            "auditor2" : project.auditor2,
            "accountant":project.accountant
            } as ICostCarrier
          })
        }
      ),
      catchError(val => {
        return of(this.getErrorMessage(val))}
      )
    );
  }

  // --- area roles and invoice rules (workflow configuration) ---
  // Errors are passed on (not converted to strings) - show them with MrbauCommonService.showError()

  getAreaRoles() : Observable<IMrbauDbService_mrba_area_role[]> {
    return this.request('GET', `${environment.serverUrl}/mrba_area_role/`).pipe(map((result) => result.mrba_area_roles));
  }

  addAreaRole(data: IMrbauDbService_mrba_area_role) : Observable<any> {
    return this.request('POST', `${environment.serverUrl}/mrba_area_role/new`, data);
  }

  updateAreaRole(data: IMrbauDbService_mrba_area_role) : Observable<any> {
    return this.request('POST', `${environment.serverUrl}/mrba_area_role/update`, data);
  }

  deleteAreaRole(mrba_areaRoleId: number) : Observable<any> {
    return this.request('POST', `${environment.serverUrl}/mrba_area_role/delete`, { mrba_areaRoleId });
  }

  resolveAreaRoles(costCarrierNumber: string) : Observable<IMrbauResolvedAreaRoles> {
    return this.request('GET', `${environment.serverUrl}/mrba_area_role/resolve/${encodeURIComponent(costCarrierNumber)}`).pipe(map((result) => result.roles));
  }

  getInvoiceRules() : Observable<IMrbauDbService_mrba_invoice_rule[]> {
    return this.request('GET', `${environment.serverUrl}/mrba_invoice_rule/`).pipe(map((result) => result.mrba_invoice_rules));
  }

  addInvoiceRule(data: IMrbauDbService_mrba_invoice_rule) : Observable<any> {
    return this.request('POST', `${environment.serverUrl}/mrba_invoice_rule/new`, data);
  }

  updateInvoiceRule(data: IMrbauDbService_mrba_invoice_rule) : Observable<any> {
    return this.request('POST', `${environment.serverUrl}/mrba_invoice_rule/update`, data);
  }

  deleteInvoiceRule(mrba_invoiceRuleId: number) : Observable<any> {
    return this.request('POST', `${environment.serverUrl}/mrba_invoice_rule/delete`, { mrba_invoiceRuleId });
  }

  evaluateInvoiceRules(costCarrierNumber: string, invoiceCategory: string | null, invoiceType: string | null, netAmountCents: number) : Observable<IMrbauInvoiceRuleRequirements> {
    const params = new URLSearchParams({ kt: costCarrierNumber, netAmountCents: String(netAmountCents) });
    if (invoiceCategory) {
      params.set('invoiceCategory', invoiceCategory);
    }
    if (invoiceType) {
      params.set('invoiceType', invoiceType);
    }
    return this.request('GET', `${environment.serverUrl}/mrba_invoice_rule/evaluate?${params.toString()}`).pipe(map((result) => result.requirements));
  }
}
