/* Mobile development kit (MDK): the ESPM sample service of SAP Mobile Services and the project files the MDK MCP
   server writes (mdk-create: CRUD offline/online projects; mdk-gen: the bottom navigation main page, the reworked
   sales order list and the caption rule asked for in SAP's tutorial "Evolve Your MDK App with Agentic AI").
   File names and JSON shapes follow the metadata of MDK projects (Application.app, *.page, *.action, *.service,
   *.global, Rules/*.js, Styles/Styles.less, i18n/i18n.properties). The sample data is MyBTP's own. */
'use strict';
(function () {
  const MDKG = window.MDKG = {};
  const J = o => JSON.stringify(o, null, '\t');

  /* ---------- ESPM sample service (com.sap.edm.sampleservice.v4) ---------- */
  const ENT = MDKG.ENT = {
    Customers: { key: 'CustomerID', title: 'Customers', icon: 'customer', props: ['CustomerID', 'FirstName', 'LastName', 'EmailAddress', 'PhoneNumber', 'City', 'Country', 'DateOfBirth'],
      cell: { Title: '{FirstName} {LastName}', Subhead: '{CustomerID}', Description: '{EmailAddress}', Footnote: '{City}, {Country}' } },
    Products: { key: 'ProductID', title: 'Products', icon: 'product', props: ['ProductID', 'Name', 'Category', 'ShortDescription', 'Price', 'CurrencyCode', 'StockQuantity'],
      cell: { Title: '{Name}', Subhead: '{Category}', Description: '{ShortDescription}', Footnote: '{Price} {CurrencyCode}' } },
    SalesOrderHeaders: { key: 'SalesOrderID', title: 'Sales Orders', icon: 'sales-order', props: ['SalesOrderID', 'CustomerID', 'CreatedAt', 'GrossAmount', 'NetAmount', 'TaxAmount', 'CurrencyCode', 'LifeCycleStatus', 'LifeCycleStatusName'],
      cell: { Title: '{SalesOrderID}', Subhead: '{CustomerID}', Description: '{CreatedAt}', Footnote: '{GrossAmount}', StatusText: '{LifeCycleStatusName}' } },
    SalesOrderItems: { key: 'ItemNumber', title: 'Sales Order Items', icon: 'sales-order-item', props: ['SalesOrderID', 'ItemNumber', 'ProductID', 'Quantity', 'QuantityUnit', 'GrossAmount', 'CurrencyCode', 'DeliveryDate'],
      cell: { Title: '{SalesOrderID} / {ItemNumber}', Subhead: '{ProductID}', Description: '{Quantity} {QuantityUnit}', Footnote: '{GrossAmount} {CurrencyCode}' } },
  };
  const C = (CustomerID, FirstName, LastName, City, Country, DateOfBirth) => ({ CustomerID, FirstName, LastName, EmailAddress: `${FirstName}.${LastName}@example.com`.toLowerCase(), PhoneNumber: '+49 6227 ' + CustomerID.slice(-6), City, Country, DateOfBirth });
  const P = (ProductID, Name, Category, Price, StockQuantity, ShortDescription) => ({ ProductID, Name, Category, ShortDescription, Price, CurrencyCode: 'EUR', StockQuantity });
  const ST = { N: 'New', P: 'In Process', C: 'Completed', X: 'Cancelled' };
  MDKG.sample = () => {
    const Customers = [C('100000000', 'Anita', 'Rao', 'Pune', 'IN', '1986-04-12'), C('100000001', 'Lukas', 'Becker', 'Berlin', 'DE', '1979-11-02'), C('100000002', 'Maria', 'Lopez', 'Madrid', 'ES', '1990-07-23'),
      C('100000003', 'Kenji', 'Sato', 'Osaka', 'JP', '1983-01-30'), C('100000004', 'Emma', 'Wilson', 'Leeds', 'GB', '1994-09-15'), C('100000005', 'Omar', 'Haddad', 'Dubai', 'AE', '1988-03-08'),
      C('100000006', 'Chloe', 'Martin', 'Lyon', 'FR', '1992-12-01'), C('100000007', 'Ravi', 'Menon', 'Kochi', 'IN', '1981-06-19')];
    const Products = [P('HT-1000', 'Notebook Basic 15', 'Notebooks', 956, 25, 'Notebook with 15" display, 8 GB memory'), P('HT-1001', 'Notebook Basic 17', 'Notebooks', 1249, 12, 'Notebook with 17" display, 16 GB memory'),
      P('HT-1030', 'Flat Screen 24', 'Monitors', 269, 40, '24" LCD monitor'), P('HT-1040', 'Laser Printer A4', 'Printers', 830, 9, 'Office laser printer, 25 pages a minute'),
      P('HT-1050', 'Wireless Mouse', 'Accessories', 29, 300, 'Optical mouse with USB receiver'), P('HT-1060', 'Ergo Keyboard', 'Accessories', 79, 150, 'Split keyboard with wrist rest'),
      P('HT-1070', 'Docking Station', 'Accessories', 189, 60, 'USB-C dock with two display ports'), P('HT-1080', 'Smartphone Alpha', 'Smartphones', 649, 35, '6.1" smartphone, 128 GB'),
      P('HT-1090', 'Tablet Air 11', 'Tablets', 549, 20, '11" tablet with stylus support'), P('HT-1100', 'Headset Pro', 'Accessories', 119, 80, 'Noise cancelling headset')];
    const SalesOrderHeaders = []; const SalesOrderItems = [];
    const st = ['N', 'P', 'C', 'C', 'X', 'P', 'N', 'C', 'P', 'C', 'N', 'P'];
    for (let i = 0; i < 12; i++) {
      const id = String(500000000 + i); const cu = Customers[i % Customers.length]; let gross = 0;
      for (let k = 0; k < 1 + (i % 3); k++) { const p = Products[(i * 3 + k) % Products.length]; const q = 1 + ((i + k) % 4); const g = +(p.Price * q * 1.19).toFixed(2); gross += g;
        SalesOrderItems.push({ SalesOrderID: id, ItemNumber: String((k + 1) * 10), ProductID: p.ProductID, Quantity: q, QuantityUnit: 'EA', GrossAmount: g, CurrencyCode: 'EUR', DeliveryDate: `2026-12-${String(18 + (i % 10)).padStart(2, '0')}` }); }
      gross = +gross.toFixed(2); const net = +(gross / 1.19).toFixed(2);
      SalesOrderHeaders.push({ SalesOrderID: id, CustomerID: cu.CustomerID, CreatedAt: `2026-12-${String(1 + i).padStart(2, '0')}T${String(8 + i % 9).padStart(2, '0')}:30:00Z`, GrossAmount: gross, NetAmount: net, TaxAmount: +(gross - net).toFixed(2), CurrencyCode: 'EUR', LifeCycleStatus: st[i], LifeCycleStatusName: ST[st[i]] });
    }
    return { Customers, Products, SalesOrderHeaders, SalesOrderItems };
  };
  MDKG.metadataXml = () => `<?xml version="1.0" encoding="utf-8"?>\n<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">\n  <edmx:DataServices>\n    <Schema Namespace="ESPM" xmlns="http://docs.oasis-open.org/odata/ns/edm">\n${Object.entries(ENT).map(([n, e]) => `      <EntityType Name="${n.replace(/s$/, '').replace(/Header$/, 'Header')}">\n        <Key><PropertyRef Name="${e.key}"/></Key>\n${e.props.map(p => `        <Property Name="${p}" Type="${/Price|Amount|Quantity/.test(p) ? 'Edm.Decimal' : /CreatedAt/.test(p) ? 'Edm.DateTimeOffset' : /DateOfBirth|DeliveryDate/.test(p) ? 'Edm.Date' : 'Edm.String'}"/>`).join('\n')}\n      </EntityType>`).join('\n')}\n      <EntityContainer Name="EntityContainer">\n${Object.keys(ENT).map(n => `        <EntitySet Name="${n}" EntityType="ESPM.${n}"/>`).join('\n')}\n      </EntityContainer>\n    </Schema>\n  </edmx:DataServices>\n</edmx:Edmx>`;

  /* ---------- project generation (mdk-create, CRUD template) ---------- */
  MDKG.SVC = 'com_sap_edm_sampleservice_v4';
  // files of a new project: root folder name = project name; entity sets as asked for
  MDKG.create = (P0, meta, ents, offline) => {
    const P = '/' + P0; const SV = MDKG.SVC; const svc = `${P}/Services/${SV}.service`; const f = {};
    f['.project.json'] = J({ Version: '1.0.0', AppName: P0, MobileService: { AppId: meta.appId, Destination: meta.dest, Org: meta.org, Space: meta.space }, Schema: '26.6', Offline: !!offline });
    f['Application.app'] = J({ _Name: P0, Version: `${P}/Globals/Application/AppDefinition_Version.global`, MainPage: `${P}/Pages/Main.page`, OnLaunch: offline ? [`${P}/Actions/Service/InitializeOffline.action`] : [`${P}/Actions/Service/InitializeOnline.action`],
      OnWillUpdate: `${P}/Rules/Application/OnWillUpdate.js`, OnDidUpdate: offline ? `${P}/Actions/Service/InitializeOffline.action` : `${P}/Actions/Service/InitializeOnline.action`, Styles: `${P}/Styles/Styles.less`, Localization: `${P}/i18n/i18n.properties`, _SchemaVersion: '26.6' });
    f['Globals/Application/AppDefinition_Version.global'] = J({ Value: '1.0.0', _Type: 'String' });
    f['Globals/Application/ApplicationName.global'] = J({ Value: 'MDK App', _Type: 'String' });
    f[`Services/${SV}.service`] = J({ DestinationName: meta.dest, OfflineEnabled: !!offline, LanguageURLParam: '', OnlineOptions: {}, PathSuffix: '', SourceType: 'Mobile', ServiceUrl: '' });
    f['Styles/Styles.less'] = '/* Styles of the app (LESS). Classes are referenced from the Styles property of controls. */\n';
    f['i18n/i18n.properties'] = ['app_name=MDK App', ...ents.map(e => `${e}=${ENT[e].title}`), 'sync_changes=Sync Changes', 'check_updates=Check for Updates', 'reset=Reset'].join('\n') + '\n';
    const userMenu = [{ Title: 'Sync Changes', OnPress: `${P}/Actions/Service/SyncStartedMessage.action`, Icon: 'sap-icon://synchronize' }, { Title: 'Support', OnPress: `${P}/Actions/Application/NavToSupport.action`, Icon: 'sap-icon://headset' },
      { Title: 'Check for Updates', OnPress: `${P}/Actions/Application/AppUpdateProgressBanner.action`, Icon: 'sap-icon://checklist-item' }, { Title: 'Reset', OnPress: `${P}/Actions/Application/Reset.action`, Icon: 'sap-icon://reset' }];
    if (!offline) userMenu.shift();
    f['Actions/Application/UserMenuPopover.action'] = J({ _Type: 'Action.Type.PopoverMenu', PopoverItems: userMenu, Title: 'User Menu' });
    f['Actions/Application/AppUpdate.action'] = J({ _Type: 'Action.Type.ApplicationUpdate', ActionResult: { _Name: 'AppUpdate' }, OnFailure: `${P}/Rules/Application/AppUpdateFailure.js`, OnSuccess: `${P}/Rules/Application/AppUpdateSuccess.js` });
    f['Actions/Application/AppUpdateProgressBanner.action'] = J({ _Type: 'Action.Type.ProgressBanner', Message: 'Checking for Updates...', OnSuccess: `${P}/Actions/Application/AppUpdate.action`, CompletionTimeout: 3 });
    f['Actions/Application/AppUpdateToastMessage.action'] = J({ _Type: 'Action.Type.ToastMessage', Message: 'Update in progress', NumberOfLines: 2, Duration: 3, Animated: true });
    f['Actions/Application/AppUpdateFailureMessage.action'] = J({ _Type: 'Action.Type.Message', Title: 'Update Failed', Message: 'Failed to update the application', OKCaption: 'OK' });
    f['Actions/Application/Reset.action'] = J({ _Type: 'Action.Type.Logout', SkipReset: false });
    f['Actions/Application/NavToSupport.action'] = J({ _Type: 'Action.Type.Navigation', PageToOpen: `${P}/Pages/Application/Support.page` });
    f['Pages/Application/Support.page'] = J({ _Type: 'Page', _Name: 'Support', Caption: 'Support', Controls: [{ _Type: 'Control.Type.SectionedTable', Sections: [{ _Type: 'Section.Type.ContactCell', ContactCells: [{ ContactCell: { Headline: 'Contact Support', ActivityItems: [{ ActivityType: 'Phone', ActivityValue: '+49 6227 7 00000' }, { ActivityType: 'Email', ActivityValue: 'support@example.com' }] } }] }] }] });
    f['Rules/Application/AppUpdateSuccess.js'] = `/**\n * Describe this function...\n * @param {IClientAPI} clientAPI\n */\nexport default function AppUpdateSuccess(clientAPI) {\n\tlet result = clientAPI.actionResults.AppUpdate.data;\n\tlet versionNum = result.split(': ')[1];\n\tif (result.startsWith('Current version is already up to date')) {\n\t\treturn clientAPI.getPageProxy().executeAction({\n\t\t\t"Name": "${P}/Actions/Application/AppUpdateToastMessage.action",\n\t\t\t"Properties": { "Message": \`You are already using the latest version: \${versionNum}\`, "NumberOfLines": 2 }\n\t\t});\n\t} else if (result === 'AppUpdate feature is not enabled or no new revision found.') {\n\t\tclientAPI.setApplicationIcon('/${P0}/Images/icon.png');\n\t}\n}\n`;
    f['Rules/Application/AppUpdateFailure.js'] = `export default function AppUpdateFailure(clientAPI) {\n\tlet result = clientAPI.actionResults.AppUpdate.error.toString();\n\treturn clientAPI.executeAction({ "Name": "${P}/Actions/Application/AppUpdateFailureMessage.action", "Properties": { "Duration": 0, "Message": result } });\n}\n`;
    f['Rules/Application/OnWillUpdate.js'] = `export default function OnWillUpdate(clientAPI) {\n\treturn clientAPI.executeAction('${P}/Actions/Application/OnWillUpdate.action').then((result) => {\n\t\tif (result.data) {\n\t\t\treturn Promise.resolve();\n\t\t}\n\t\treturn Promise.reject('User Deferred');\n\t});\n}\n`;
    f['Actions/Application/OnWillUpdate.action'] = J({ _Type: 'Action.Type.Message', Message: 'A new version of the application is now ready to apply. Do you want to update to this version?', Title: 'New Version Available!', OKCaption: 'Now', CancelCaption: 'Later' });
    if (offline) {
      f['Actions/Service/InitializeOffline.action'] = J({ _Type: 'Action.Type.OfflineOData.Initialize', Service: svc, DefiningRequests: ents.map(e => ({ Name: e, QueryOptions: '' })), ShowActivityIndicator: true, ActivityIndicatorText: 'Downloading...', OnSuccess: `${P}/Actions/Service/InitializeOfflineSuccessMessage.action` });
      f['Actions/Service/InitializeOfflineSuccessMessage.action'] = J({ _Type: 'Action.Type.ToastMessage', Message: 'Application data initialized', IsIconHidden: true, NumberOfLines: 2 });
      f['Actions/Service/SyncStartedMessage.action'] = J({ _Type: 'Action.Type.BannerMessage', Message: 'Sync in progress...', OnSuccess: `${P}/Actions/Service/UploadOffline.action` });
      f['Actions/Service/UploadOffline.action'] = J({ _Type: 'Action.Type.OfflineOData.Upload', Service: svc, ShowActivityIndicator: false, OnSuccess: `${P}/Actions/Service/DownloadOffline.action` });
      f['Actions/Service/DownloadOffline.action'] = J({ _Type: 'Action.Type.OfflineOData.Download', Service: svc, DefiningRequests: ents.map(e => ({ Name: e, QueryOptions: '' })), OnSuccess: `${P}/Actions/Service/SyncSuccessMessage.action` });
      f['Actions/Service/SyncSuccessMessage.action'] = J({ _Type: 'Action.Type.ToastMessage', Message: 'Sync completed' });
    } else f['Actions/Service/InitializeOnline.action'] = J({ _Type: 'Action.Type.ODataService.Initialize', Service: svc, ShowActivityIndicator: true });
    f['Pages/Main.page'] = J({ _Type: 'Page', _Name: 'Main', Caption: 'Main', PrefersLargeCaption: true,
      ActionBar: { Items: [{ _Name: 'ActionBarItem0', Position: 'Right', Caption: 'User Menu', Icon: 'sap-icon://customer', OnPress: `${P}/Actions/Application/UserMenuPopover.action` }] },
      Controls: [{ _Type: 'Control.Type.SectionedTable', _Name: 'SectionedTable', Sections: [{ _Type: 'Section.Type.SimplePropertyCollection', _Name: 'SectionSimplePropertyCollection0', Header: { Caption: SV },
        SimplePropertyCells: ents.map(e => ({ SimplePropertyCell: { _Name: e, KeyName: ENT[e].title, Value: '', AccessoryType: 'disclosureIndicator', OnPress: `${P}/Actions/${e}/NavTo${e}_List.action` } })) }] }] });
    ents.forEach(e => {
      const D = ENT[e]; const ro = [D.key];
      const cellProps = Object.assign({}, D.cell);
      f[`Actions/${e}/NavTo${e}_List.action`] = J({ _Type: 'Action.Type.Navigation', PageToOpen: `${P}/Pages/${e}/${e}_List.page` });
      f[`Actions/${e}/NavTo${e}_Detail.action`] = J({ _Type: 'Action.Type.Navigation', PageToOpen: `${P}/Pages/${e}/${e}_Detail.page` });
      f[`Actions/${e}/NavTo${e}_Create.action`] = J({ _Type: 'Action.Type.Navigation', PageToOpen: `${P}/Pages/${e}/${e}_Create.page`, ModalPage: true });
      f[`Actions/${e}/NavTo${e}_Edit.action`] = J({ _Type: 'Action.Type.Navigation', PageToOpen: `${P}/Pages/${e}/${e}_Edit.page`, ModalPage: true });
      f[`Actions/${e}/${e}_CreateEntity.action`] = J({ _Type: 'Action.Type.ODataService.CreateEntity', Target: { Service: svc, EntitySet: e }, Properties: Object.fromEntries(D.props.map(p => [p, `#Control:${p}/#Value`])), OnSuccess: '/' + P0 + '/Actions/CloseModalPage_Complete.action' });
      f[`Actions/${e}/${e}_UpdateEntity.action`] = J({ _Type: 'Action.Type.ODataService.UpdateEntity', Target: { Service: svc, EntitySet: e, ReadLink: '{@odata.readLink}' }, Properties: Object.fromEntries(D.props.filter(p => !ro.includes(p)).map(p => [p, `#Control:${p}/#Value`])), OnSuccess: '/' + P0 + '/Actions/CloseModalPage_Complete.action' });
      f[`Actions/${e}/${e}_DeleteEntity.action`] = J({ _Type: 'Action.Type.ODataService.DeleteEntity', Target: { Service: svc, EntitySet: e, ReadLink: '{@odata.readLink}' }, OnSuccess: `${P}/Actions/CloseCurrentPage.action` });
      f[`Pages/${e}/${e}_List.page`] = J({ _Type: 'Page', _Name: `${e}_List`, Caption: D.title,
        ActionBar: { Items: [{ Position: 'Right', SystemItem: 'Add', OnPress: `${P}/Actions/${e}/NavTo${e}_Create.action` }] },
        Controls: [{ _Type: 'Control.Type.SectionedTable', _Name: 'SectionedTable', Sections: [{ _Type: 'Section.Type.ObjectTable', _Name: 'SectionObjectTable0', Target: { Service: svc, EntitySet: e, QueryOptions: '' },
          ObjectCell: Object.assign({ AccessoryType: 'disclosureIndicator', OnPress: `${P}/Actions/${e}/NavTo${e}_Detail.action` }, cellProps), Search: { Enabled: true }, EmptySection: { Caption: 'No record found!' } }] }] });
      f[`Pages/${e}/${e}_Detail.page`] = J({ _Type: 'Page', _Name: `${e}_Detail`, Caption: 'Details',
        ActionBar: { Items: [{ Position: 'Right', SystemItem: 'Edit', OnPress: `${P}/Actions/${e}/NavTo${e}_Edit.action` }, { Position: 'Right', SystemItem: 'Trash', OnPress: `${P}/Actions/${e}/${e}_DeleteEntity.action` }] },
        Controls: [{ _Type: 'Control.Type.SectionedTable', Sections: [{ _Type: 'Section.Type.ObjectHeader', ObjectHeader: { HeadlineText: cellProps.Title, Subhead: cellProps.Subhead } },
          { _Type: 'Section.Type.KeyValue', KeyAndValues: D.props.map(p => ({ KeyName: p, Value: `{${p}}` })) }] }] });
      const formCells = only => D.props.filter(p => !only || !ro.includes(p)).map(p => ({ _Type: 'Control.Type.FormCell.SimpleProperty', _Name: p, Caption: p, Value: only ? `{${p}}` : '' }));
      f[`Pages/${e}/${e}_Create.page`] = J({ _Type: 'Page', _Name: `${e}_Create`, Caption: `Create ${D.title.replace(/s$/, '')}`, ActionBar: { Items: [{ Position: 'Left', SystemItem: 'Cancel', OnPress: `${P}/Actions/CloseModalPage_Cancel.action` }, { Position: 'Right', SystemItem: 'Save', OnPress: `${P}/Actions/${e}/${e}_CreateEntity.action` }] },
        Controls: [{ _Type: 'Control.Type.FormCellContainer', _Name: 'FormCellContainer', Sections: [{ Controls: formCells(false) }] }] });
      f[`Pages/${e}/${e}_Edit.page`] = J({ _Type: 'Page', _Name: `${e}_Edit`, Caption: `Update ${D.title.replace(/s$/, '')}`, ActionBar: { Items: [{ Position: 'Left', SystemItem: 'Cancel', OnPress: `${P}/Actions/CloseModalPage_Cancel.action` }, { Position: 'Right', SystemItem: 'Save', OnPress: `${P}/Actions/${e}/${e}_UpdateEntity.action` }] },
        Controls: [{ _Type: 'Control.Type.FormCellContainer', _Name: 'FormCellContainer', Sections: [{ Controls: formCells(true) }] }] });
    });
    f['Actions/CloseModalPage_Complete.action'] = J({ _Type: 'Action.Type.ClosePage', DismissModal: 'Action.Type.ClosePage.Completed' });
    f['Actions/CloseModalPage_Cancel.action'] = J({ _Type: 'Action.Type.ClosePage', DismissModal: 'Action.Type.ClosePage.Canceled' });
    f['Actions/CloseCurrentPage.action'] = J({ _Type: 'Action.Type.ClosePage' });
    return f;
  };

  /* ---------- mdk-gen: the changes of SAP's "evolve" tutorial ---------- */
  MDKG.bottomNav = (P0, ents) => J({ _Type: 'Page', _Name: 'Main', Caption: '',
    ActionBar: { Items: [{ _Name: 'ActionBarItem0', Position: 'Right', Caption: 'User Menu', Icon: 'sap-icon://customer', OnPress: `/${P0}/Actions/Application/UserMenuPopover.action` }] },
    Controls: [{ _Type: 'Control.Type.BottomNavigation', _Name: 'BottomNavigation', Items: ents.map(e => ({ _Name: e, Caption: ENT[e].title, Image: `sap-icon://${ENT[e].icon}`, PageToOpen: `/${P0}/Pages/${e}/${e}_List.page` })) }] });
  MDKG.soList = (P0, captionRule) => J({ _Type: 'Page', _Name: 'SalesOrderHeaders_List', Caption: captionRule ? `/${P0}/Rules/SalesOrderHeaders/SalesOrderHeaders_ListCaption.js` : 'Sales Orders',
    ActionBar: { Items: [{ Position: 'Right', SystemItem: 'Add', OnPress: `/${P0}/Actions/SalesOrderHeaders/NavToSalesOrderHeaders_Create.action` }] },
    Controls: [{ _Type: 'Control.Type.SectionedTable', _Name: 'SectionedTable', Sections: [{ _Type: 'Section.Type.ObjectTable', _Name: 'SectionObjectTable0', Target: { Service: `/${P0}/Services/${MDKG.SVC}.service`, EntitySet: 'SalesOrderHeaders', QueryOptions: '$expand=Customer&$orderby=CreatedAt desc' },
      ObjectCell: { AccessoryType: 'disclosureIndicator', Title: 'Order {SalesOrderID}', Subhead: '{Customer/FirstName} {Customer/LastName}', Description: "$(DT,{CreatedAt},'','','')", Footnote: "$(C,{GrossAmount},{CurrencyCode},'',{maximumFractionDigits:2,useGrouping:true})", StatusText: '{LifeCycleStatusName}',
        Styles: { StatusText: `/${P0}/Rules/SalesOrderHeaders/StatusStyle.js` }, OnPress: `/${P0}/Actions/SalesOrderHeaders/NavToSalesOrderHeaders_Detail.action` }, Search: { Enabled: true }, EmptySection: { Caption: 'No sales orders found' } }] }] });
  MDKG.statusRule = () => `/**\n * Returns the style class for the status of a sales order (classes in Styles/Styles.less).\n * @param {IClientAPI} clientAPI\n */\nexport default function StatusStyle(clientAPI) {\n\tconst status = clientAPI.binding.LifeCycleStatus;\n\tswitch (status) {\n\t\tcase 'N': return 'StatusNew';\n\t\tcase 'P': return 'StatusInProcess';\n\t\tcase 'C': return 'StatusCompleted';\n\t\tcase 'X': return 'StatusCancelled';\n\t\tdefault: return '';\n\t}\n}\n`;
  MDKG.statusLess = '\n/* sales order status (StatusText of the list) */\n.StatusNew { font-color: #0a6ed1; }\n.StatusInProcess { font-color: #e9730c; }\n.StatusCompleted { font-color: #107e3e; }\n.StatusCancelled { font-color: #bb0000; }\n';
  MDKG.captionRule = P0 => `/**\n * Caption of the sales order list with the number of sales orders, for example "Sales Orders (12)".\n * @param {IClientAPI} clientAPI\n */\nexport default function SalesOrderHeaders_ListCaption(clientAPI) {\n\treturn clientAPI.count('/${P0}/Services/${MDKG.SVC}.service', 'SalesOrderHeaders', '').then((count) => {\n\t\treturn \`Sales Orders (\${count})\`;\n\t});\n}\n`;
})();
