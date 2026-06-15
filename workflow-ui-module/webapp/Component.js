sap.ui.define(
  [
    "sap/ui/core/UIComponent",
    "myuicasestudy/workflowuimodule/model/models",
    "sap/ui/Device",
    "sap/m/MessageToast"
  ],
  function (UIComponent, models, Device, MessageToast) {
    "use strict";

    return UIComponent.extend(
      "myuicasestudy.workflowuimodule.Component",
      {
        metadata: {
          manifest: "json",
        },

        /**
         * The component is initialized by UI5 automatically during the startup of the app and calls the init method once.
         * @public
         * @override
         */
        init: function () {
          // call the base component's init function
          UIComponent.prototype.init.apply(this, arguments);

          // enable routing
          this.getRouter().initialize();

          // set the device model
          this.setModel(models.createDeviceModel(), "device");

          this.setTaskModels();

          this.getInboxAPI().addAction(
            {
              action: "APPROVE",
              label: "Approve",
              type: "accept", // (Optional property) Define for positive appearance
            },
            function () {
              // this.completeTask(true);
              this._openDecisionDialog(true, "approve");
            },
            this
          );

          this.getInboxAPI().addAction(
            {
              action: "REJECT",
              label: "Reject",
              type: "reject", // (Optional property) Define for negative appearance
            },
            function () {
              // this.completeTask(false);
              this._openDecisionDialog(false, "reject");
            },
            this
          );
        },

        setTaskModels: function () {
          // set the task model
          var startupParameters = this.getComponentData().startupParameters;
          this.setModel(startupParameters.taskModel, "task");

          // set the task context model
          var taskContextModel = new sap.ui.model.json.JSONModel(
            this._getTaskInstancesBaseURL() + "/context"
          );
          this.setModel(taskContextModel, "context");
        },

        _getTaskInstancesBaseURL: function () {
          return (
            this._getWorkflowRuntimeBaseURL() +
            "/task-instances/" +
            this.getTaskInstanceID()
          );
        },

        _getWorkflowRuntimeBaseURL: function () {
          var appId = this.getManifestEntry("/sap.app/id");
          var appPath = appId.replaceAll(".", "/");
          var appModulePath = jQuery.sap.getModulePath(appPath);

          return appModulePath + "/bpmworkflowruntime/v1";
        },

        getTaskInstanceID: function () {
          return this.getModel("task").getData().InstanceID;
        },

        getInboxAPI: function () {
          var startupParameters = this.getComponentData().startupParameters;
          return startupParameters.inboxAPI;
        },

        // completeTask: function (approvalStatus) {
        //   this.getModel("context").setProperty("/approved", approvalStatus);
        //   this._patchTaskInstance();
        //   this._refreshTaskList();
        // },

        completeTask: function (approvalStatus, outcomeId, sComment) {
            var oContextModel = this.getModel("context");
            oContextModel.setProperty("/approved", approvalStatus);
            oContextModel.setProperty("/decision", outcomeId);
            oContextModel.setProperty("/comment", sComment); // Matches your BPA output property

            this._patchTaskInstance(outcomeId);
            this._refreshTaskList();
            
            MessageToast.show("Task " + (approvalStatus ? "Approved" : "Rejected") + " successfully.");
        },

        _patchTaskInstance: function (outcomeId) {
          var data = {
            status: "COMPLETED",
            context: this.getModel("context").getData(),
            decision: outcomeId
          };

          jQuery.ajax({
            url: this._getTaskInstancesBaseURL(),
            method: "PATCH",
            contentType: "application/json",
            async: false,
            data: JSON.stringify(data),
            headers: {
              "X-CSRF-Token": this._fetchToken(),
            },
          });
        },

        _fetchToken: function () {
          var fetchedToken;

          jQuery.ajax({
            url: this._getWorkflowRuntimeBaseURL() + "/xsrf-token",
            method: "GET",
            async: false,
            headers: {
              "X-CSRF-Token": "Fetch",
            },
            success(result, xhr, data) {
              fetchedToken = data.getResponseHeader("X-CSRF-Token");
            },
          });
          return fetchedToken;
        },

        _refreshTaskList: function () {
          this.getInboxAPI().updateTask("NA", this.getTaskInstanceID());
        },

         _openDecisionDialog: function (bApproved, sOutcomeId) {
    // 1. Always destroy the previous instance if it exists to ensure a fresh start
    if (this.oSubmitDialog) {
        this.oSubmitDialog.destroy();
        this.oSubmitDialog = null;
    }

    this._bApproved = bApproved;
    this._sOutcomeId = sOutcomeId;

    var sTitle = bApproved ? "Approve Confirmation" : "Reject Confirmation";
    var sMsg = bApproved ? "Do you want to approve this registration?" : "Do you want to reject this registration?";
    var sStatusState = bApproved ? sap.ui.core.ValueState.Success : sap.ui.core.ValueState.Error;

    // 2. Create the dialog with a structured, clean Form layout
    this.oSubmitDialog = new sap.m.Dialog({
        type: sap.m.DialogType.Message,
        title: sTitle,
        state: sStatusState, // Visual indicator header border (Green for Approval, Red for Rejection)
        contentWidth: "400px",
        content: [
            new sap.m.VBox({
                class: "sapUiSmallMargin",
                items: [
                    // Clear, prominent descriptive text
                    new sap.m.Text({
                        text: sMsg,
                        class: "sapUiSmallMarginBottom"
                    }),
                    // Form layout for perfectly aligned fields
                    new sap.ui.layout.form.SimpleForm({
                        editable: true,
                        layout: sap.ui.layout.form.SimpleFormLayout.ResponsiveGridLayout,
                        labelSpanXL: 12, labelSpanL: 12, labelSpanM: 12, labelSpanS: 12, // Force label on top
                        content: [
                            new sap.m.Label({
                                text: "Decision Notes",
                                required: true,
                                labelFor: "submissionNote"
                            }),
                            new sap.m.TextArea("submissionNote", {
                                width: "100%",
                                rows: 4,
                                growing: true,
                                maxLength: 500,
                                showExceededText: true,
                                placeholder: "Provide justification or notes here...",
                                liveChange: function (oEvent) {
                                    var sText = oEvent.getParameter("value");
                                    // Enable submit only if text is entered
                                    this.oSubmitDialog.getBeginButton().setEnabled(sText.trim().length > 0);
                                }.bind(this)
                            })
                        ]
                    })
                ]
            })
        ],

        // beginButton: new sap.m.Button({
        //     type: sap.m.ButtonType.Emphasized,
        //     text: bApproved ? "Approve" : "Reject", // Dynamic button context
        //     enabled: false,
        //     press: function () {
        //         // Safely grab the value by Core ID since it's uniquely named
        //         var sNote = sap.ui.getCore().byId("submissionNote").getValue();

        //         // Call your workflow end task
        //         this.completeTask(this._bApproved, this._sOutcomeId, sNote);
        //         this.oSubmitDialog.close();
        //     }.bind(this)
        // }),

        beginButton: new sap.m.Button({
    type: sap.m.ButtonType.Emphasized,
    text: bApproved ? "Approve" : "Reject",
    enabled: false,
    press: function () {
        // 1. Get the TextArea control via sap.ui.getCore().byId
        var oTextArea = sap.ui.getCore().byId("submissionNote");
        var sNote = oTextArea ? oTextArea.getValue() : "";

        // 2. Pass sNote as the THIRD parameter to your completeTask function
        if (this.completeTask) {
            this.completeTask(this._bApproved, this._sOutcomeId, sNote);
        } else {
            console.error("completeTask method is missing!");
        }
        
        this.oSubmitDialog.close();
    }.bind(this)
}),

        endButton: new sap.m.Button({
            text: "Cancel",
            press: function () {
                this.oSubmitDialog.close();
            }.bind(this)
        }),

        // 3. Clean up memory on close
        afterClose: function() {
            this.oSubmitDialog.destroy();
            this.oSubmitDialog = null;
        }.bind(this)
    });

    this.oSubmitDialog.open();
},
      }
    );
  }
);
