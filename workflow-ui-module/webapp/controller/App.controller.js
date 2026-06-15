sap.ui.define(
    [
        "sap/ui/core/mvc/Controller",
        "sap/ui/model/json/JSONModel",
        "sap/m/MessageBox",
        "sap/m/MessageToast"
    ],
    function(BaseController, JSONModel, MessageBox, MessageToast) {
      "use strict";
  
      return BaseController.extend("myuicasestudy.workflowuimodule.controller.App", {
        onInit: function () {
            // 1. Initialize local JSON model for the Request
            var oViewModel = new JSONModel();
            this.getView().setModel(oViewModel, "casestudyModel");

            // 2. Get the Workflow Context Model
            var oContextModel = this.getOwnerComponent().getModel("context");

            if (oContextModel) {
                var oData = oContextModel.getData();
                
               
                if (oData && oData.casestudyGuid) {
                    this._loadRequestData();
                } else {
                    
                    oContextModel.attachRequestCompleted(() => {
                        var oCompletedData = oContextModel.getData();
                        if (oCompletedData && oCompletedData.casestudyGuid) {
                            this._loadRequestData();
                        } else {
                            console.error("Workflow context loaded, but casestudyGuid is missing.", oCompletedData);
                        }
                    });
                }
            } else {
                console.error("Workflow 'context' model could not be found on the component.");
            }
        },

        _loadRequestData: function () {
            var oODataModel = this.getOwnerComponent().getModel();
            if (!oODataModel) {
                console.error("OData root model not found");
                return;
            }

           
            var oContextModel = this.getOwnerComponent().getModel("context");
            var oContextData = oContextModel ? oContextModel.getData() : null;
            
            if (!oContextData || !oContextData.casestudyGuid) {
                console.error("Aborting OData fetch: No casestudyGuid available in context context.", oContextData);
                return;
            }

            var sGuid = oContextData.casestudyGuid; 
            
            var sPath = "/Requests(ID=" + sGuid + ")";

            sap.ui.core.BusyIndicator.show(0);

          
            var oBinding = oODataModel.bindContext(sPath, null, {
              
                "$expand": "items($select=ID,itemName,quantity,price),supplier($select=ID,name,contactEmail)",
                
                "$select": "ID,title,description,totalValue,status,riskScore"
            });

            oBinding.requestObject().then((oData) => {
                sap.ui.core.BusyIndicator.hide();

                if (oData) {
                    var oViewModel = this.getView().getModel("casestudyModel");

                    // Map CDS entity fields safely into your named JSON casestudyModel
                    oViewModel.setProperty("/request",  oData);
                    oViewModel.setProperty("/items",    oData.items    || []);
                    oViewModel.setProperty("/supplier", oData.supplier || {});

                    // If riskScore exists, handle UI display logic safely
                    if (oData.riskScore !== null && oData.riskScore !== undefined) {
                        if (typeof this._setRiskDisplay === "function") {
                            this._setRiskDisplay(oData.riskScore);
                        }
                    }

                    console.log("Request loaded successfully:", oData);
                }
            }).catch((oError) => {
                sap.ui.core.BusyIndicator.hide();
                MessageBox.error("Failed to load Procurement Request details from backend service.");
                console.error("OData Load Error Details:", oError);
            });
        }

      });
    }
  );
  