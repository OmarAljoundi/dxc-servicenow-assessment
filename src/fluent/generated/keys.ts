import '@servicenow/sdk/global'

declare global {
    namespace Now {
        namespace Internal {
            interface Keys extends KeysRegistry {
                explicit: {
                    'aiux-color-swatch|legal-service-portal': {
                        table: 'sys_aix_color_swatch'
                        id: '2ebe2ea0ce0da8858368023f662e323b'
                    }
                    'aiux-experience-page-rel|x-2324809-legalux-home-page': {
                        table: 'sys_aix_experience_page_rel'
                        id: 'b448ecdd40355657e726af5e882c6ced'
                    }
                    'aiux-experience-page-rel|x-2324809-legalux-incidents-page': {
                        table: 'sys_aix_experience_page_rel'
                        id: 'c665f2acff201b1d651e61c8f490c93d'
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
                    'aiux-page-widget|x-2324809-legalux-home-page': {
                        table: 'sys_aix_widget'
                        id: '73e09f54e2f493abccd726d95d677b0b'
                    }
                    'aiux-page-widget|x-2324809-legalux-incidents-page': {
                        table: 'sys_aix_widget'
                        id: '3dd13ebd674187ce0e8a16932ae67d39'
                    }
                    'aiux-page|x-2324809-legalux-home-page': {
                        table: 'sys_aix_page'
                        id: '6d6805ddb2831489f4adda565417552b'
                    }
                    'aiux-page|x-2324809-legalux-incidents-page': {
                        table: 'sys_aix_page'
                        id: '6dcbec7080561c8877a0a91016467a83'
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
                        table: 'sn_glider_source_artifact'
                        id: '9c18786ca26848808e5e6d2a50ca002d'
                        key: {
                            name: 'aiux-source 8f05af9c251ff670a14a9033d2fdd1a6'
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
