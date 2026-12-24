/* MyBTP: ABAP programs that people ask a model for: read customers, open orders, materials or an infotype, loop over a table, a class with
   a method, texts, dates, TRY and CATCH, a unit test, a CDS view, RAP, a list on the screen, a call of a language model.
   F.abapTask(prompt) returns the answer or ''. It reads the released CDS views of SAP S/4HANA; the note names the classic tables. */
'use strict';
(function () {
  if (typeof FakeLLM === 'undefined' || !FakeLLM.fileTask) return;
  const F = FakeLLM;
  const block = t => `\`\`\`abap\n${t.trim()}\n\`\`\``;

  /* ---------- reading data: [words, CDS view, fields, sort field, field of the date, classic tables, program, condition for "open"] ---------- */
  const DATA = [
    [/\bpurchase orders?\b|\bpurchasing documents?\b|\bekko\b|\bpos\b/i, 'I_PurchaseOrderAPI01', ['PurchaseOrder', 'Supplier', 'PurchaseOrderDate', 'CompanyCode'], 'PurchaseOrder', 'PurchaseOrderDate', 'EKKO and EKPO', 'purchase_orders'],
    [/\b(?:billing documents?|invoices?|vbrk)\b/i, 'I_BillingDocument', ['BillingDocument', 'SoldToParty', 'BillingDocumentDate', 'TotalNetAmount', 'TransactionCurrency'], 'BillingDocument', 'BillingDocumentDate', 'VBRK and VBRP', 'invoices'],
    [/\b(?:sales )?orders?\b|\bvbak\b/i, 'I_SalesOrder', ['SalesOrder', 'SoldToParty', 'CreationDate', 'TotalNetAmount', 'TransactionCurrency'], 'SalesOrder', 'CreationDate', 'VBAK and VBAP', 'orders', "OverallSDProcessStatus <> 'C'"],
    [/\bcustomers?\b|\bkna1\b/i, 'I_Customer', ['Customer', 'CustomerName', 'Country', 'CityName'], 'CustomerName', 'CreationDate', 'KNA1', 'customers'],
    [/\b(?:suppliers?|vendors?|lfa1)\b/i, 'I_Supplier', ['Supplier', 'SupplierName', 'Country', 'CityName'], 'SupplierName', 'CreationDate', 'LFA1', 'suppliers'],
    [/\b(?:products?|materials?|articles?|mara)\b/i, 'I_Product', ['Product', 'ProductType', 'ProductGroup', 'BaseUnit'], 'Product', 'CreationDate', 'MARA, with the texts in MAKT', 'products'],
    [/\bcompany codes?\b|\bt001\b/i, 'I_CompanyCode', ['CompanyCode', 'CompanyCodeName', 'Country', 'Currency'], 'CompanyCode', '', 'T001', 'company_codes'],
    [/\bcost cent(?:er|re)s?\b/i, 'I_CostCenter', ['ControllingArea', 'CostCenter', 'ValidityEndDate', 'CompanyCode'], 'CostCenter', '', 'CSKS', 'cost_centers'],
  ];
  const LAND = { germany: 'DE', german: 'DE', france: 'FR', french: 'FR', india: 'IN', indian: 'IN', spain: 'ES', italy: 'IT', usa: 'US', 'united states': 'US', austria: 'AT', poland: 'PL', japan: 'JP', china: 'CN', brazil: 'BR', canada: 'CA', 'united kingdom': 'GB', switzerland: 'CH', netherlands: 'NL' };
  const read = p => {
    const d = DATA.find(([re]) => re.test(p)); if (!d) return ''; const [, view, cols, sort, date, tab, name, open] = d; const low = p.toLowerCase(); const where = []; const notes = []; const par = []; let m;
    const land = Object.keys(LAND).find(x => new RegExp(`\\b${x}\\b`).test(low)); if (land && cols.includes('Country')) where.push(`Country = '${LAND[land]}'`);
    if (open && /\bopen\b|\bnot (?:yet )?(?:completed|finished|delivered)\b/.test(low)) { where.push(open); notes.push('Status `C` means completely processed.'); }
    if (/\b(?:one|an?|single|by number|with the number|number \d+|given)\b/.test(low) && /\bpurchase order\b|\border\b|\bcustomer\b|\bsupplier\b|\bproduct\b|\bmaterial\b/.test(low) && !/\b(?:all|every|orders|customers|suppliers|products|materials|list|top)\b/.test(low)) { par.push(`PARAMETERS p_key TYPE ${view}-${cols[0]} OBLIGATORY.`); where.push(`${cols[0]} = @p_key`); }
    if (date && (m = /\b(?:last|past) (\d+) days\b/.exec(low))) { par.push(`DATA(gv_from) = CONV d( sy-datum - ${m[1]} ).`); where.push(`${date} >= @gv_from`); } else if (date && /\btoday\b/.test(low)) where.push(`${date} = @sy-datum`); else if (date && (/\bthis year\b/.test(low) || (m = /\b(?:in|from|of|since) (20\d\d)\b/.exec(low)))) { const y = m ? m[1] : '2026'; where.push(`${date} >= '${y}0101'`); if (!/\bsince\b/.test(low)) where.push(`${date} <= '${y}1231'`); }
    if ((m = /\b(?:more than|over|above|greater than) (?:€|eur|usd|inr)?\s*(\d[\d,.]*)/.exec(low)) && cols.includes('TotalNetAmount')) where.push(`TotalNetAmount > ${m[1].replace(/[,.](?=\d{3}\b)/g, '')}`);
    const top = (/\b(?:top|first|last|latest|newest|largest)\s+(\d+)\b/.exec(low) || [])[1]; const big = /\b(?:top|largest|biggest|highest)\b/.test(low) && cols.includes('TotalNetAmount'); const late = /\b(?:latest|newest|last|recent)\b/.test(low) && date && cols.includes(date);
    const by = (/\b(?:sort|sorted|order|ordered)(?: (?:them|it))? by (?:the )?(\w+)/.exec(low) || [])[1]; const col = by && ({ date, name: cols.find(x => /Name$/.test(x)), amount: 'TotalNetAmount', value: 'TotalNetAmount', price: 'TotalNetAmount', country: 'Country', city: 'CityName', customer: cols.find(x => /^(?:SoldToParty|Customer)$/.test(x)), supplier: 'Supplier', number: cols[0], type: 'ProductType', group: 'ProductGroup' }[by] || cols.find(x => x.toLowerCase() === by)); const order = col && cols.includes(col) ? `${col}${/\bdescending\b|\bnewest\b|\blatest\b|\bhighest\b|\blargest\b/.test(low) ? ' DESCENDING' : ''}` : ''; const single = par.length && /p_key/.test(par[0]); const w = where.map((x, i) => `${i ? '    AND ' : '  WHERE '}${x}`).join('\n'); const out = cols.map(c => (c === 'TotalNetAmount' ? 'ls_row-TotalNetAmount CURRENCY ls_row-TransactionCurrency' : `ls_row-${c}`));
    const code = `REPORT z_${single ? `one_${name.replace(/s$/, '')}` : name}.\n${par.length ? `\n${par.join('\n')}\n` : ''}\nSELECT ${cols.join(', ')}\n  FROM ${view}\n${w ? `${w}\n` : ''}  ORDER BY ${order ? order : big ? 'TotalNetAmount DESCENDING' : late ? `${date} DESCENDING` : sort}\n  INTO TABLE @DATA(lt_rows)\n  UP TO ${single ? 1 : top || 100} ROWS.\n\nIF lt_rows IS INITIAL.\n  WRITE / 'Nothing found.'.\nENDIF.\n\nLOOP AT lt_rows INTO DATA(ls_row).\n  WRITE: / ${out.join(', ')}.\nENDLOOP.`;
    return `Here is the program:\n\n${block(code)}\n\n${notes.length ? `${notes.join(' ')} ` : ''}\`${view}\` is a released CDS view of SAP S/4HANA; the classic tables are ${tab}. In ABAP Cloud there are no reports: put the SELECT into a class with \`if_oo_adt_classrun\` and write with \`out->write( lt_rows )\`.`;
  };

  /* ---------- samples: [words, what it is, code, note] ---------- */
  const LIST = [
    [/\b(?:language model|llm|gen(?:erative)? ?ai|gpt\S*|claude|gemini|prompt|islm|completion|ai sdk|ai core)\b/i, 'ABAP that asks a language model, with the ABAP AI SDK', `
CLASS zcl_ask_model DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
ENDCLASS.

CLASS zcl_ask_model IMPLEMENTATION.
  METHOD if_oo_adt_classrun~main.
    TRY.
        DATA(lo_api) = cl_aic_islm_compl_api_factory=>get( )->create_instance( islm_scenario = 'ZDEMO_INTS' ).
        DATA(lo_messages) = lo_api->create_message_container( ).
        lo_messages->set_system_role( \`Answer in one sentence.\` ).
        lo_messages->add_user_message( \`What is a released API?\` ).
        out->write( lo_api->execute_for_messages( lo_messages )->get_completion( ) ).
      CATCH cx_aic_api_factory cx_aic_completion_api INTO DATA(lx_error).
        out->write( lx_error->get_text( ) ).
    ENDTRY.
  ENDMETHOD.
ENDCLASS.`, '`ZDEMO_INTS` is an intelligent scenario that you create first and activate in the app Intelligent Scenario Management. The tutorials of the learning path "AI in ABAP" under Practice in MyBTP go through all the steps.'],
    [/\binfo ?types?\b|\b(?:employees?|personnel|pernr|hr|pa0\d{3})\b/i, 'Read an infotype of an employee', `
REPORT z_read_infotype.

PARAMETERS p_pernr TYPE pernr_d OBLIGATORY.

DATA lt_0001 TYPE STANDARD TABLE OF p0001.

CALL FUNCTION 'HR_READ_INFOTYPE'
  EXPORTING
    pernr           = p_pernr
    infty           = '0001'
    begda           = sy-datum
    endda           = sy-datum
  TABLES
    infty_tab       = lt_0001
  EXCEPTIONS
    infty_not_found = 1
    OTHERS          = 2.

IF sy-subrc <> 0 OR lt_0001 IS INITIAL.
  WRITE / 'No organizational assignment for today, or no authorization.'.
  RETURN.
ENDIF.

DATA(ls_0001) = lt_0001[ 1 ].
WRITE: / ls_0001-pernr, ls_0001-ename, ls_0001-orgeh, ls_0001-plans.`, 'The function module checks the authorization, a direct SELECT on `PA0001` does not. For many employees take a report with the logical database PNPCE: `INFOTYPES: 0001, 0002.`, `GET peras.` and `rp_provide_from_last`. Personal data must not go into a prompt without masking.'],
    [/\b(?:unit )?tests?\b|\btest class\b|\baunit\b/i, 'A unit test in ABAP', `
CLASS ltc_calculator DEFINITION FINAL FOR TESTING
  DURATION SHORT RISK LEVEL HARMLESS.
  PRIVATE SECTION.
    DATA mo_cut TYPE REF TO zcl_calculator.
    METHODS setup.
    METHODS adds_two_numbers FOR TESTING.
ENDCLASS.

CLASS ltc_calculator IMPLEMENTATION.
  METHOD setup.
    mo_cut = NEW #( ).
  ENDMETHOD.

  METHOD adds_two_numbers.
    cl_abap_unit_assert=>assert_equals(
      act = mo_cut->add( iv_a = 2 iv_b = 3 )
      exp = 5 ).
  ENDMETHOD.
ENDCLASS.`, 'It stands on the tab **Test Classes** of the class `zcl_calculator` in ABAP development tools. Ctrl+Shift+F10 runs it. `setup` runs before each test, so that no test depends on another one.'],
    [/\b(?:cds|view entit(?:y|ies)|core data)\b/i, 'A CDS view in ABAP', `
@AccessControl.authorizationCheck: #CHECK
@EndUserText.label: 'Open sales orders'
define view entity ZI_OpenSalesOrder
  as select from I_SalesOrder
{
  key SalesOrder,
      SoldToParty,
      CreationDate,
      @Semantics.amount.currencyCode: 'TransactionCurrency'
      TotalNetAmount,
      TransactionCurrency
}
where OverallSDProcessStatus <> 'C'`, 'Read it in ABAP like a table: `SELECT * FROM ZI_OpenSalesOrder INTO TABLE @DATA(lt_open).` With `#CHECK` an access control (DCL) decides which rows a user sees. This is not the CDS of CAP: the idea is the same, the syntax is another one.'],
    [/\b(?:rap|behaviou?r (?:definition|implementation)|bdef|business object)\b/i, 'A behavior definition in RAP', `
managed implementation in class zbp_i_leaverequest unique;
strict ( 2 );

define behavior for ZI_LeaveRequest alias LeaveRequest
persistent table zleave_request
lock master
authorization master ( instance )
etag master LastChangedAt
{
  create;
  update;
  delete;

  field ( numbering : managed, readonly ) RequestUUID;
  field ( mandatory ) EmployeeId, StartDate, EndDate;

  validation checkDates on save { create; field StartDate, EndDate; }
  action ( features : instance ) approve result [1] $self;

  mapping for zleave_request
  {
    RequestUUID   = request_uuid;
    EmployeeId    = employee_id;
    StartDate     = start_date;
    EndDate       = end_date;
    LastChangedAt = last_changed_at;
  }
}`, '`managed` means that the framework saves the data; you write only the check and the action. In ABAP development tools a quick fix (Ctrl+1) creates the methods in the class `zbp_i_leaverequest`.'],
    [/\b(?:alv|salv|grid|list on the screen|table on the screen)\b/i, 'Show a table with ALV', `
REPORT z_company_codes.

SELECT CompanyCode, CompanyCodeName, Country, Currency
  FROM I_CompanyCode
  ORDER BY CompanyCode
  INTO TABLE @DATA(lt_rows).

TRY.
    cl_salv_table=>factory(
      IMPORTING r_salv_table = DATA(lo_alv)
      CHANGING  t_table      = lt_rows ).
    lo_alv->get_functions( )->set_all( ).
    lo_alv->get_columns( )->set_optimize( ).
    lo_alv->display( ).
  CATCH cx_salv_msg INTO DATA(lx_error).
    MESSAGE lx_error TYPE 'E'.
ENDTRY.`, 'The user can sort, filter and export the list. For a new app take a CDS view with RAP and SAP Fiori elements instead.'],
    [/\b(?:selection screen|select-options|parameters?|input field)\b/i, 'A report with a selection screen', `
REPORT z_orders_by_date.

DATA gv_date TYPE vbak-erdat.

PARAMETERS     p_kunnr TYPE vbak-kunnr OBLIGATORY.
SELECT-OPTIONS s_date  FOR gv_date.

START-OF-SELECTION.
  SELECT SalesOrder, CreationDate, TotalNetAmount, TransactionCurrency
    FROM I_SalesOrder
    WHERE SoldToParty  =  @p_kunnr
      AND CreationDate IN @s_date
    ORDER BY CreationDate
    INTO TABLE @DATA(lt_orders).

  WRITE: / 'Orders found:', lines( lt_orders ).`, '`PARAMETERS` gives one field, `SELECT-OPTIONS` a range with from and to. An empty range means: no limit.'],
    [/\b(?:try|catch|exceptions?|error handling|handle errors?)\b/i, 'Catch an error in ABAP', `
REPORT z_try.

PARAMETERS p_count TYPE i DEFAULT 0.

TRY.
    DATA(lv_share) = 100 / p_count.
    WRITE: / 'Share:', lv_share.
  CATCH cx_sy_zerodivide INTO DATA(lx_error).
    DATA(lv_text) = lx_error->get_text( ).
    WRITE: / 'Not possible:', lv_text.
ENDTRY.`, 'Catch the exact class, not `cx_root`: otherwise you hide mistakes that you should see. Raise your own ones with `RAISE EXCEPTION NEW zcx_my_error( )`.'],
    [/\bread table\b|\btable expression\b|\bsingle (?:row|line)\b|\bone (?:row|line)\b.*\binternal table\b|\bline_exists\b/i, 'Read one row of an internal table', `
" with an empty row if nothing fits
DATA(ls_order) = VALUE #( lt_orders[ id = 2 ] OPTIONAL ).

" only check whether it exists
IF line_exists( lt_orders[ id = 2 ] ).
  " ...
ENDIF.

" change the row in the table itself
ASSIGN lt_orders[ id = 2 ] TO FIELD-SYMBOL(<ls_order>).
IF sy-subrc = 0.
  <ls_order>-amount = 300.
ENDIF.`, 'Without `OPTIONAL` a missing row raises `cx_sy_itab_line_not_found`. The old way is `READ TABLE lt_orders INTO DATA(ls_order) WITH KEY id = 2.` and a look at `sy-subrc`.'],
    [/\b(?:delete|remove|insert|append|add|update|change|modify)\b.*\b(?:rows?|lines?|entry|entries|records?|duplicates?)\b|\bdelete adjacent\b/i, 'Add, change and delete rows in ABAP', `
" internal table
APPEND VALUE #( id = 4 city = \`Pune\` amount = 90 ) TO lt_orders.
DELETE lt_orders WHERE amount < 100.
LOOP AT lt_orders ASSIGNING FIELD-SYMBOL(<ls_order>) WHERE city = \`Pune\`.
  <ls_order>-city = \`Mumbai\`.
ENDLOOP.

SORT lt_orders BY city.
DELETE ADJACENT DUPLICATES FROM lt_orders COMPARING city.

" your own table in the database
INSERT zorders FROM TABLE @( VALUE #( ( id = 5 city = \`Goa\` ) ) ).
UPDATE zorders SET city = 'Mumbai' WHERE id = 5.
DELETE FROM zorders WHERE id = 5.
IF sy-subrc = 0.
  COMMIT WORK.
ENDIF.`, '`DELETE ADJACENT DUPLICATES` only finds rows that stand next to each other, so sort before it. Never change tables of SAP this way: use a BAPI, a released API or RAP. In RAP the framework does the `COMMIT WORK`.'],
    [/\binternal tables?\b|\bloop\b|\bsort\b|\bfilter\b|\bgroup by\b|\breduce\b/i, 'Work with an internal table', `
TYPES: BEGIN OF ty_order,
         id     TYPE i,
         city   TYPE string,
         amount TYPE p LENGTH 10 DECIMALS 2,
       END OF ty_order.
DATA lt_orders TYPE STANDARD TABLE OF ty_order WITH EMPTY KEY.

lt_orders = VALUE #( ( id = 1 city = \`Pune\`   amount = '250.00' )
                     ( id = 2 city = \`Berlin\` amount = '1200.00' )
                     ( id = 3 city = \`Pune\`   amount = '700.00' ) ).
SORT lt_orders BY amount DESCENDING.

LOOP AT lt_orders INTO DATA(ls_order) WHERE amount > 500.
  WRITE: / ls_order-id, ls_order-city, ls_order-amount.
ENDLOOP.

DATA(lv_total) = REDUCE ty_order-amount( INIT s TYPE ty_order-amount
                                         FOR ls IN lt_orders NEXT s = s + ls-amount ).
WRITE: / 'Total:', lv_total.`, 'The table lives in the memory of the program. Let the database do the sums if the data comes from there: `SELECT city, SUM( amount ) … GROUP BY city`.'],
    [/\b(?:concatenat\w*|strings?|texts?|split|substring|template)\b/i, 'Texts in ABAP', `
DATA(lv_first) = \`Lara\`.
DATA(lv_full)  = lv_first && \` \` && \`Lind\`.
DATA(lv_line)  = |Hello { lv_full }, today is { sy-datum DATE = ISO }.|.

SPLIT lv_full AT space INTO DATA(lv_name1) DATA(lv_name2).
DATA(lv_upper) = to_upper( lv_name2 ).
DATA(lv_part)  = substring( val = lv_full off = 0 len = 4 ).
DATA(lv_new)   = replace( val = lv_line sub = \`Hello\` with = \`Welcome\` ).

WRITE: / lv_line, / lv_upper, / lv_part, / lv_new.`, 'The template between `|` and `|` is the easiest way to put values into a text. `CONCATENATE a b INTO c SEPARATED BY space.` is the old way.'],
    [/\b(?:dates?|days?|months?)\b/i, 'Dates in ABAP', `
DATA(lv_today) = cl_abap_context_info=>get_system_date( ).
DATA(lv_due)   = CONV d( lv_today + 14 ).
DATA(lv_days)  = lv_due - lv_today.
DATA(lv_first) = CONV d( |{ lv_today(6) }01| ).

WRITE: / |Today:        { lv_today DATE = ISO }|,
       / |Due:          { lv_due DATE = USER }|,
       / |Days left:    { lv_days }|,
       / |Month begins: { lv_first DATE = ISO }|.`, 'A date is stored as `YYYYMMDD`, but you can calculate with it in days. In classic ABAP `sy-datum` is the date of the server.'],
    [/\b(?:http|rest|api|web ?service|odata|json|service)\b/i, 'Call an API from ABAP', `
CLASS zcl_call_api DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
ENDCLASS.

CLASS zcl_call_api IMPLEMENTATION.
  METHOD if_oo_adt_classrun~main.
    TRY.
        DATA(lo_dest) = cl_http_destination_provider=>create_by_url( i_url = 'https://api.example.com/items' ).
        DATA(lo_client) = cl_web_http_client_manager=>create_by_http_destination( lo_dest ).
        DATA(lo_response) = lo_client->execute( if_web_http_client=>get ).
        out->write( lo_response->get_status( )-code ).
        out->write( lo_response->get_text( ) ).
      CATCH cx_http_dest_provider_error cx_web_http_client_error INTO DATA(lx_error).
        out->write( lx_error->get_text( ) ).
    ENDTRY.
  ENDMETHOD.
ENDCLASS.`, 'Run the class with F9 in ABAP development tools. For a real system use a communication arrangement instead of a fixed URL. JSON becomes an ABAP structure with `/ui2/cl_json=>deserialize` or `xco_cp_json`.'],
    [/\b(?:class|method|object|oo|interface|adds?|calculat\w*)\b/i, 'A class with a method', `
CLASS zcl_calculator DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
    METHODS add
      IMPORTING iv_a          TYPE i
                iv_b          TYPE i
      RETURNING VALUE(rv_sum) TYPE i.
ENDCLASS.

CLASS zcl_calculator IMPLEMENTATION.
  METHOD add.
    rv_sum = iv_a + iv_b.
  ENDMETHOD.

  METHOD if_oo_adt_classrun~main.
    out->write( add( iv_a = 2 iv_b = 3 ) ).
  ENDMETHOD.
ENDCLASS.`, 'Run it with F9 in ABAP development tools; the console shows 5. The interface `if_oo_adt_classrun` is only needed for this run.'],
  ];
  const FRAME = p => {
    const task = p.replace(/^\s*(?:please\s+)?(?:write|create|generate|give me|show me)\s+(?:an?\s+|the\s+|some\s+)?/i, '').replace(/[.!?\s]+$/, '').slice(0, 90);
    return `I have no ready sample for exactly this, so here is a frame:\n\n${block(`
REPORT z_my_program.

" Task: ${task}
PARAMETERS p_max TYPE i DEFAULT 100.

START-OF-SELECTION.
  " 1. read the data
  " 2. check and calculate
  " 3. show or save the result
  WRITE: / 'Rows at most:', p_max.`)}\n\nTell me the tables or CDS views, the fields and an example of the result, and I will fill in the steps.`;
  };

  // "Write …", "ABAP: …", "How do I … in ABAP?", "ABAP loop over an internal table"
  const NOT = /\b(?:what(?:'s| (?:is|are|does|do))|why|when|where|who|which|explain|describe|differences?|vs|versus|compare[ds]?|learn(?:ing)?|benefits?|advantages?|disadvantages?|cost|salary|interview|jobs?|developers?|poem|translate|summari[sz]e|review|convert|migrate|environment|cloud (?:system|environment)|roadmap|future|course|book|certification)\b/i;
  const ABOUT = /\babap\b|\brap\b(?=.*\b(?:behaviou?r|definition|bdef|code|example)\b)|\balv\b|\binfo ?types?\b(?=.*\b(?:read|code|report|program|select)\b)|\b(?:read|select|get)\b.*\binfo ?types?\b|\bbehaviou?r definition\b/i;
  F.abapTask = raw => {
    const p = String(raw || '').trim().replace(/^(?:what(?:'s| is) the|which) abap (?:command|statement|code|syntax|keyword)s? (?:is )?(?:do (?:i|you) (?:use|need) )?(?:for|to)\b/i, 'How to ABAP').replace(/^(How to ABAP (?:a |an |the )?)(read|sort|loop|select|insert|append|split|delet|updat|writ|creat|convert|call|join|modify)t?ing\b/, (a, h, v) => h + v + (/[tl]$/.test(v) && /^(?:delet|updat|writ|creat)$/.test(v) ? 'e' : '')); if (!ABOUT.test(p) || p.length > 260 || /\n|```/.test(p)) return ''; if (/\bhello,? world\b/i.test(p)) return /\babap\b/i.test(p) && F.code ? `${F.code(p)}\n\nRun it with F8. In ABAP Cloud the same is a class with \`if_oo_adt_classrun\` and \`out->write( \`Hello, world!\` )\`, started with F9.` : ''; if (NOT.test(p.replace(/\bwhere (?=\w+ (?:is|are)\b)/gi, ' '))) return '';
    const make = /^\s*(?:(?:please|can you|could you|i need|i want)\s+)*(?:write|create|generate|give|show|build|make|code|develop|need|draft|an?\b|some\b)/i.test(p), how = /^\s*(?:how (?:do|can|would|should|to)\b)/i.test(p), short = p.split(/\s+/).length <= 12; if (!make && !how && !short) return '';
    const t = p.replace(/\babap(?: cloud)?\b/gi, ' '); const entry = LIST.find(([re]) => re.test(t)); const reads = /\b(?:read|select|get|list|lists|find|show|shows|display|fetch|all|reads|selects|top|open|latest)\b/i.test(t) && !/\b(?:test|class|cds|view|rap|alv|unit|infotypes?|api|loop)\b/i.test(t) ? read(t) : ''; if (reads) return reads;
    if (/\b(?:table|data)\b/i.test(t) && /\b(?:read|select|get|fetch)\b/i.test(t) && !/\binternal\b|\bread table\b/i.test(t)) return read('customers'); if (entry) return `${entry[1]}:\n\n${block(entry[2])}\n\n${entry[3]}`;
    if (/^\s*how\b/i.test(p)) return ''; if (/\b(?:program|report|code|function|script|sample|example|snippet)\b/i.test(t) || make) return read(t) || FRAME(p); return '';
  };
  F.ABAPS = LIST;
  const base = F.codeTask; F.codeTask = raw => F.abapTask(raw) || base(raw);
})();
