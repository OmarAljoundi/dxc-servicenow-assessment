import '@servicenow/sdk/global'

declare global {
    namespace Now {
        namespace Internal {
            interface Keys extends KeysRegistry {
                explicit: {
                    'aiux-acl|experience:legal-service-portal|read|allow_if||user_is_authenticated': {
                        table: 'sys_security_acl'
                        id: '0a5661b269d440a8a1105929d7794e25'
                    }
                    'aiux-acl|x-2324809-legalux-workspace-page|read|allow_if|x_2324809_legal.compliance,x_2324809_legal.counsel,x_2324809_legal.general_counsel,x_2324809_legal.triage': {
                        table: 'sys_security_acl'
                        id: '0276e3df9145411193e62c4df447f427'
                    }
                    'aiux-color-swatch|legal-service-portal': {
                        table: 'sys_aix_color_swatch'
                        id: '2ebe2ea0ce0da8858368023f662e323b'
                    }
                    'aiux-dependency|document-title.js': {
                        table: 'sys_aix_dependency'
                        id: '61f2fd7113f9fcc9aff00283409508a8'
                        deleted: false
                    }
                    'aiux-dependency|form-layout.js': {
                        table: 'sys_aix_dependency'
                        id: 'c88a9d307b71b402b1578a823bdc4bf3'
                    }
                    'aiux-dependency|legal-request.js': {
                        table: 'sys_aix_dependency'
                        id: '58425d8b85572148d5d960cb5f9c35b0'
                    }
                    'aiux-experience-page-rel|x-2324809-legalux-home-page': {
                        table: 'sys_aix_experience_page_rel'
                        id: 'b448ecdd40355657e726af5e882c6ced'
                        deleted: false
                    }
                    'aiux-experience-page-rel|x-2324809-legalux-incidents-page': {
                        table: 'sys_aix_experience_page_rel'
                        id: 'c665f2acff201b1d651e61c8f490c93d'
                        deleted: true
                    }
                    'aiux-experience-page-rel|x-2324809-legalux-my-requests-page': {
                        table: 'sys_aix_experience_page_rel'
                        id: 'cf492dc101caf4238e2a823511ecd75a'
                    }
                    'aiux-experience-page-rel|x-2324809-legalux-new-request-page': {
                        table: 'sys_aix_experience_page_rel'
                        id: '76ff52aa1a5d74705c734c16412209f7'
                    }
                    'aiux-experience-page-rel|x-2324809-legalux-request-page': {
                        table: 'sys_aix_experience_page_rel'
                        id: 'a5daf877a193ff16d2d297776c610adb'
                    }
                    'aiux-experience-page-rel|x-2324809-legalux-spike-record-form-page': {
                        table: 'sys_aix_experience_page_rel'
                        id: '3ae0c8c6231506a1f5902d048548c6d2'
                        deleted: true
                    }
                    'aiux-experience-page-rel|x-2324809-legalux-workspace-page': {
                        table: 'sys_aix_experience_page_rel'
                        id: 'c159e5cc3819d4972ea25114d62347a1'
                    }
                    'aiux-experience-prop|appHeadCss': {
                        table: 'sys_aix_experience_properties'
                        id: 'aa7ddb585a58362ef4a0125c048a6b6a'
                    }
                    'aiux-experience-prop|appPlatform': {
                        table: 'sys_aix_experience_properties'
                        id: '4c1f3f3508f140aabca28ad7bf804bb1'
                    }
                    'aiux-experience-prop|appTailwindCss': {
                        table: 'sys_aix_experience_properties'
                        id: '459860cb44f316e95afeac24abfd055c'
                    }
                    'aiux-experience|legal-service-portal': {
                        table: 'sys_aix_experience'
                        id: 'c2e44d349c2909fa7508a1666714bad1'
                    }
                    'aiux-layout-widget|lifecycle': {
                        table: 'sys_aix_widget'
                        id: '7102246596ee4c9af1d14a24bc5ef999'
                    }
                    'aiux-m2m-widget-dep|x-2324809-legalux-home-page|legal-request.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: 'd65fc988829d2c76077d46f2cba8f599'
                    }
                    'aiux-m2m-widget-dep|x-2324809-legalux-my-requests-page|document-title.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: '34575fcff3a4f2a3a881d88b250da373'
                        deleted: false
                    }
                    'aiux-m2m-widget-dep|x-2324809-legalux-my-requests-page|legal-request.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: 'f028593236b8bc89867386e36fe5d2b3'
                    }
                    'aiux-m2m-widget-dep|x-2324809-legalux-new-request-page|document-title.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: '3880cfc6ebd750ea01f5a50f62642473'
                        deleted: false
                    }
                    'aiux-m2m-widget-dep|x-2324809-legalux-new-request-page|form-layout.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: '2b6eddba7868c22aacf17146098666e8'
                    }
                    'aiux-m2m-widget-dep|x-2324809-legalux-new-request-page|legal-request.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: 'c532e9ed4b15d353c87f52c3fb1a3359'
                    }
                    'aiux-m2m-widget-dep|x-2324809-legalux-request-page|document-title.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: 'f4aab96539901bf68a274dd53ef622cc'
                        deleted: false
                    }
                    'aiux-m2m-widget-dep|x-2324809-legalux-request-page|form-layout.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: '61a1fa33acea2ab1e70ae1ced47d5a8a'
                    }
                    'aiux-m2m-widget-dep|x-2324809-legalux-request-page|legal-request.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: '4f5edb70bd0f7f2860c2d8764a4cb9b9'
                    }
                    'aiux-m2m-widget-dep|x-2324809-legalux-workspace-page|document-title.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: 'fbdadfc0952fb3cbe36771b9250d9464'
                    }
                    'aiux-m2m-widget-dep|x-2324809-legalux-workspace-page|legal-request.js': {
                        table: 'sys_aix_m2m_widget_dependency'
                        id: 'd2b65faad5db8b7b25358b0df5a60ddf'
                    }
                    'aiux-page-widget|x-2324809-legalux-home-page': {
                        table: 'sys_aix_widget'
                        id: '73e09f54e2f493abccd726d95d677b0b'
                        deleted: false
                    }
                    'aiux-page-widget|x-2324809-legalux-incidents-page': {
                        table: 'sys_aix_widget'
                        id: '3dd13ebd674187ce0e8a16932ae67d39'
                        deleted: true
                    }
                    'aiux-page-widget|x-2324809-legalux-my-requests-page': {
                        table: 'sys_aix_widget'
                        id: 'f5de436070a164d2cc742c8005e6d95f'
                    }
                    'aiux-page-widget|x-2324809-legalux-new-request-page': {
                        table: 'sys_aix_widget'
                        id: 'e536aafd2a449b2b4a4747d73c389864'
                    }
                    'aiux-page-widget|x-2324809-legalux-request-page': {
                        table: 'sys_aix_widget'
                        id: '6c322ad16ddbba1519585ca387f6ca5c'
                    }
                    'aiux-page-widget|x-2324809-legalux-spike-record-form-page': {
                        table: 'sys_aix_widget'
                        id: '44a8bcfddb635406732cc08ad8bbbe2f'
                        deleted: true
                    }
                    'aiux-page-widget|x-2324809-legalux-workspace-page': {
                        table: 'sys_aix_widget'
                        id: 'f6d4e7f53be231f0d6f1f09994a16e7e'
                    }
                    'aiux-page|x-2324809-legalux-home-page': {
                        table: 'sys_aix_page'
                        id: '6d6805ddb2831489f4adda565417552b'
                        deleted: false
                    }
                    'aiux-page|x-2324809-legalux-incidents-page': {
                        table: 'sys_aix_page'
                        id: '6dcbec7080561c8877a0a91016467a83'
                        deleted: true
                    }
                    'aiux-page|x-2324809-legalux-my-requests-page': {
                        table: 'sys_aix_page'
                        id: '8ec338e7a98d05d30072db04de716bc4'
                    }
                    'aiux-page|x-2324809-legalux-new-request-page': {
                        table: 'sys_aix_page'
                        id: 'a018b62c3dccfff1c07b8b0633b7b5a2'
                    }
                    'aiux-page|x-2324809-legalux-request-page': {
                        table: 'sys_aix_page'
                        id: 'f0d1d13cab25d3a31ebb5939b0afbbe1'
                    }
                    'aiux-page|x-2324809-legalux-spike-record-form-page': {
                        table: 'sys_aix_page'
                        id: '9434966f7e21c51162807daae9d7aaec'
                        deleted: true
                    }
                    'aiux-page|x-2324809-legalux-workspace-page': {
                        table: 'sys_aix_page'
                        id: 'd7b2a6495214f8ff0f7b419ab5bddaa2'
                    }
                    'aiux-project|x_2324809_legalux_legal_service_portal': {
                        table: 'sys_aix_project'
                        id: '8f05af9c251ff670a14a9033d2fdd1a6'
                    }
                    'aiux-theme|legal-service-portal': {
                        table: 'sys_aix_theme'
                        id: '19d5309a62d1f3a8333793b29314a842'
                    }
                    'aiux-widget|aiux-hello-world': {
                        table: 'sys_aix_widget'
                        id: '61563d85a31a3126e6c28621c755356d'
                        deleted: true
                    }
                    'aiux-widget|legal-request-form': {
                        table: 'sys_aix_widget'
                        id: '1af9f360809c393b1d105625f2410fb1'
                        deleted: true
                    }
                    'aiux-widget|legal-smoke-test': {
                        table: 'sys_aix_widget'
                        id: 'd92fab0cf45f2572adf37ba18b29c739'
                        deleted: true
                    }
                    bom_json: {
                        table: 'sys_module'
                        id: '232dbbb7fbc94aa49328c04de8a27ba6'
                    }
                    package_json: {
                        table: 'sys_module'
                        id: '65d3c6f0dea149768202e33d411f9032'
                    }
                    'sys-analytics-app|legal-service-portal': {
                        table: 'sys_analytics_app'
                        id: '7529a40a544f96f0fe10da0ac3efe994'
                    }
                }
                composite: [
                    {
                        table: 'sys_security_acl_role'
                        id: '503814fde91e4e9c9ff233c3241cbf96'
                        key: {
                            sys_security_acl: '0276e3df9145411193e62c4df447f427'
                            sys_user_role: {
                                id: 'c19abfaf9da64414a3cdd722b4e069b6'
                                key: {
                                    name: 'x_2324809_legal.counsel'
                                }
                            }
                        }
                    },
                    {
                        table: 'sys_security_acl_role'
                        id: '71153b43e3c242bab247e8b113a084b9'
                        key: {
                            sys_security_acl: '0276e3df9145411193e62c4df447f427'
                            sys_user_role: {
                                id: 'a334b000a65844469f16ae480a704eec'
                                key: {
                                    name: 'x_2324809_legal.general_counsel'
                                }
                            }
                        }
                    },
                    {
                        table: 'sys_security_acl_role'
                        id: '9640654079c84f9392f46104f41205f3'
                        key: {
                            sys_security_acl: '0276e3df9145411193e62c4df447f427'
                            sys_user_role: {
                                id: 'b87f8b7f2e304f9fb00920acfb87ae2e'
                                key: {
                                    name: 'x_2324809_legal.compliance'
                                }
                            }
                        }
                    },
                    {
                        table: 'sn_glider_source_artifact'
                        id: '9c18786ca26848808e5e6d2a50ca002d'
                        key: {
                            name: 'aiux-source 8f05af9c251ff670a14a9033d2fdd1a6'
                        }
                    },
                    {
                        table: 'sys_security_acl_role'
                        id: 'd064355e42bd4d0e80f2ef573958bc8f'
                        key: {
                            sys_security_acl: '0276e3df9145411193e62c4df447f427'
                            sys_user_role: {
                                id: '3acb8818b0224b8f9768b001adbd1068'
                                key: {
                                    name: 'x_2324809_legal.triage'
                                }
                            }
                        }
                    },
                    {
                        table: 'sn_glider_source_artifact_m2m'
                        id: 'f425a787112548fe956e821f5a4195d7'
                        key: {
                            application_file: '8f05af9c251ff670a14a9033d2fdd1a6'
                            source_artifact: '9c18786ca26848808e5e6d2a50ca002d'
                        }
                    },
                ]
            }
        }
    }
}
