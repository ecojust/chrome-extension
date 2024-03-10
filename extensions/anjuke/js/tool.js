window.XHRTool = {
  get: async (url, params) => {
    return new Promise((resolve, reject) => {
      axios
        .get(url, {
          params: params,
        })
        .then(function (response) {
          resolve(response);
        })
        .catch(function (error) {
          reject(error);
        });
    });
  },
  sleep: async (time) => {
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        resolve(true);
      }, time);
    });
  },
};

function jsonToExcel(column, bodyData, sheetName = "Excle表格", headData) {
  // 组装表头
  let theadHtml = "";
  if (headData) {
    headData.map((list) => {
      let th = "";
      list.map((item) => {
        th += `
          <th colspan="${item.colspan || 1}" rowspan="${item.rowspan || 1}">
            ${item.header + "\t"}
          </th>
        `;
      });
      theadHtml += `<tr>${th}</tr>`;
    });
  } else {
    let th = "";
    column.map((item) => {
      th += `
          <th colspan="${item.colspan || 1}" rowspan="${item.rowspan || 1}">
            ${item.header + "\t"}
          </th>
        `;
    });
    theadHtml += `<tr>${th}</tr>`;
  }

  // 组装表体
  let tbodyHtml = "";
  bodyData.map((item) => {
    let td = "";
    column.map((n) => {
      const val = item[n.key] || "";
      td += `<td style="text-align: center;background:red;">${val + "\t"}</td>`;
    });
    tbodyHtml += `<tr>${td}</tr>`;
  });

  // 将table添加到html中，在html中加入excel和sheet元素
  let template = `
    <html lang="" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
      <head>
        <title></title>
        <xml>
          <x:ExcelWorkbook>
            <x:ExcelWorksheets>
              <x:ExcelWorksheet>
              <x:Name>${sheetName}</x:Name>
              <x:WorksheetOptions>
                <x:DisplayGridlines/>
              </x:WorksheetOptions>
              </x:ExcelWorksheet>
            </x:ExcelWorksheets>
          </x:ExcelWorkbook>
        </xml>
      </head>
      <body>
        <table>
          <thead>${theadHtml}</thead>
          <tbody>${tbodyHtml}</tbody>
        </table>
      </body>
    </html>
  `;

  // encodeURIComponent 解决中文乱码
  const uri =
    "data:text/xlsx;charset=utf-8,\ufeff" + encodeURIComponent(template);

  // 通过创建a标签实现
  const link = document.createElement("a");
  link.href = uri;
  link.download = `${sheetName + ".xlsx"}`; // 设置文件名
  link.click();
}

function jsonToExcel2(column, bodyData, sheetName = "Excle表格", headData) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("sheet1");

  worksheet.columns = column || [
    {
      header: "姓名",
      key: "name",
      width: 15,
      style: { font: { size: 11, weight: 900 } },
    },
    { header: "性别", key: "gender", width: 10 },
    { header: "年龄", key: "age", width: 10 },
    { header: "电话号码", key: "phoneNumber", width: 20 },
  ];

  // worksheet.getColumn("H").dataValidation = {
  //   type: "list",
  //   allowBlank: false,
  //   showDropDown: true,
  //   showInputMessage: true,
  //   prompt: "Please select an option",
  //   inputMessage: "Please select an option",
  //   error: {
  //     type: "dataValidationError",
  //     message: "Please select an option",
  //   },
  //   missingDataLabel: "Missing Option",
  //   list: { values: ["主要", "次要"] },
  // };
  // const options = ["Option 1", "Option 2", "Option 3"];
  // worksheet.getRow(1).getCell("H").options = {
  //   insertData: true,
  //   data: options,
  // };

  // 添加数据行
  const data = bodyData || [
    { name: "小明", gender: "男", age: 18, phoneNumber: "13333333333" },
    { name: "小红", gender: "女", age: 20, phoneNumber: "14444444444" },
    { name: "小李", gender: "男", age: 25, phoneNumber: "15555555555" },
  ];

  // worksheet.getColumn("D").alignment = { wrapText: true, horizontal: "left" };
  // worksheet.getColumn("F").alignment = { wrapText: true, horizontal: "left" };
  // worksheet.getColumn("G").alignment = { wrapText: true, horizontal: "left" };

  worksheet.getRow(1).alignment = {
    wrapText: true,
    horizontal: "center",
    vertical: "center",
  };
  worksheet.getRow(1).font = { size: 14, bold: true };
  let re = /http/; // 字符串中包含http,则默认为图片地址

  data.forEach((row) => {
    for (let key in row) {
      if (re.test(row[key])) {
        // 如果为图片，则需要加div包住图片
        row[key] = `
        <div>
        <img src="${row[key]}" width="400" height="400 alt="">
        </div>
        `;
      }
    }

    console.log(row);

    worksheet.addRow(row);
  });

  workbook.xlsx
    .writeBuffer()
    .then((buffer) => window.saveAs(new Blob([buffer]), `${sheetName}.xlsx`))
    .catch((err) => console.log("Error writing excel export", err));
}

/* eslint-disable */
let idTmr;
const getExplorer = () => {
  let explorer = window.navigator.userAgent;
  //ie
  if (explorer.indexOf("MSIE") >= 0) {
    return "ie";
  }
  //firefox
  else if (explorer.indexOf("Firefox") >= 0) {
    return "Firefox";
  }
  //Chrome
  else if (explorer.indexOf("Chrome") >= 0) {
    return "Chrome";
  }
  //Opera
  else if (explorer.indexOf("Opera") >= 0) {
    return "Opera";
  }
  //Safari
  else if (explorer.indexOf("Safari") >= 0) {
    return "Safari";
  }
};
// 判断浏览器是否为IE
const exportToExcel = (data, name) => {
  // 判断是否为IE
  if (getExplorer() == "ie") {
    tableToIE(data, name);
  } else {
    tableToNotIE(data, name);
  }
};

const Cleanup = () => {
  window.clearInterval(idTmr);
};

// ie浏览器下执行
const tableToIE = (data, name) => {
  let curTbl = data;
  let oXL = new ActiveXObject("Excel.Application");

  //创建AX对象excel
  let oWB = oXL.Workbooks.Add();
  //获取workbook对象
  let xlsheet = oWB.Worksheets(1);
  //激活当前sheet
  let sel = document.body.createTextRange();
  sel.moveToElementText(curTbl);
  //把表格中的内容移到TextRange中
  sel.select;
  //全选TextRange中内容
  sel.execCommand("Copy");
  //复制TextRange中内容
  xlsheet.Paste();
  //粘贴到活动的EXCEL中

  oXL.Visible = true;
  //设置excel可见属性

  try {
    let fname = oXL.Application.GetSaveAsFilename(
      "Excel.xls",
      "Excel Spreadsheets (*.xls), *.xls"
    );
  } catch (e) {
    print("Nested catch caught " + e);
  } finally {
    oWB.SaveAs(fname);

    oWB.Close((savechanges = false));
    //xls.visible = false;
    oXL.Quit();
    oXL = null;
    // 结束excel进程，退出完成
    window.setInterval("Cleanup();", 1);
    idTmr = window.setInterval("Cleanup();", 1);
  }
};

// 非ie浏览器下执行
const tableToNotIE = (function () {
  // 编码要用utf-8不然默认gbk会出现中文乱码
  let uri = "data:application/vnd.ms-excel;base64,",
    template =
      '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="UTF-8"><!--[if gte mso 9]><xml><x:ExcelWorkbook><x:ExcelWorksheets><x:ExcelWorksheet><x:Name>{worksheet}</x:Name><x:WorksheetOptions><x:DisplayGridlines/></x:WorksheetOptions></x:ExcelWorksheet></x:ExcelWorksheets></x:ExcelWorkbook></xml><![endif]--></head><body><table>{table}</table></body></html>',
    base64 = function (s) {
      return window.btoa(unescape(encodeURIComponent(s)));
    },
    format = (s, c) => {
      return s.replace(/{(\w+)}/g, (m, p) => {
        return c[p];
      });
    };
  return (table, name) => {
    let ctx = {
      worksheet: name,
      table,
    };

    //创建下载
    let link = document.createElement("a");
    link.setAttribute("href", uri + base64(format(template, ctx)));

    link.setAttribute("download", name);

    // window.location.href = uri + base64(format(template, ctx))
    link.click();
  };
})();

// 导出函数
//columns, dataSource
const export2Excel = (columns, dataSource, dataname) => {
  let re = /http/; // 字符串中包含http,则默认为图片地址
  var theadData = columns.map((c) => c.header);

  var keys = columns.map((c) => c.key);

  var tbodyData = dataSource.map((d) => {
    for (var k in d) {
      if (!keys.includes(k)) {
        delete d[k];
      }
    }
    return d;
  });

  let th_len = theadData.length; // 表头的长度
  let tb_len = tbodyData.length; // 记录条数
  let width = 40; // 设置图片大小
  let height = 180;

  // 添加表头信息
  let thead = "<thead><tr>";
  for (let i = 0; i < th_len; i++) {
    thead += "<th>" + theadData[i] + "</th>";
  }
  thead += "</tr></thead>";

  // 添加每一行数据
  let tbody = "<tbody>";
  for (let i = 0; i < tb_len; i++) {
    tbody += `<tr style="height:${height}px;">`;
    let row = tbodyData[i]; // 获取每一行数据

    keys.forEach((key) => {
      if (re.test(row[key])) {
        // 如果为图片，则需要加div包住图片
        //
        tbody +=
          '<td style="width:' +
          width * 3 +
          "px; height:" +
          height +
          "px; text-align: center; vertical-align: middle\"><img src='" +
          row[key] +
          "' " +
          " " +
          "width=" +
          '"' +
          width * 3 +
          '"' +
          " " +
          "height=" +
          '"' +
          height +
          '"' +
          "></td>";
      } else {
        tbody +=
          '<td style="width:' +
          180 +
          "px; height:" +
          height +
          'px; text-align: center; vertical-align: middle">' +
          row[key] +
          "</td>";
      }
    });
  }
  tbody += "</tr>";

  tbody += "</tbody>";

  let table = thead + tbody;

  // 导出表格
  exportToExcel(table, dataname);
};

window.ExcelTool = {
  jsonToExcel: jsonToExcel,
  jsonToExcel2: jsonToExcel2,
  jsonToExcel3: export2Excel,
};
